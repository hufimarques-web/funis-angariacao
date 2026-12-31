// Armazém próprio do funil (independente do CRM) — redundância para NUNCA perder um lead.
// Grava cada candidatura no Vercel KV (Upstash Redis) antes sequer de falar com o CRM.
// Assim, mesmo que o CRM principal esteja em baixo ou a chamada falhe, o lead fica cá —
// e dá para ver em /angariar/crm. É a "dupla verificação".
//
// Variáveis (criadas automaticamente ao ligar o store "KV / Upstash" na Vercel):
//   KV_REST_API_URL  / KV_REST_API_TOKEN            (nomes da integração Vercel KV)
//   UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN  (nomes da integração Upstash)
// Suportamos os dois. Sem elas, o armazém fica desligado (o funil continua a funcionar).
import { createHash } from "node:crypto";
import { Redis } from "@upstash/redis";

const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

export const kvOn = () => !!(url && token);

const redis = kvOn() ? new Redis({ url: url!, token: token! }) : null;

const LIST = "qamar:leads"; // lista de ids, mais recentes primeiro
const KEY = (id: string) => `qamar:lead:${id}`;
const DEDUP = (sig: string) => `qamar:dedup:${createHash("sha1").update(sig).digest("hex")}`;
const MAX = 10000; // guarda os últimos 10 000 leads

export type LeadRecord = {
  id: string;
  createdAt: string;
  nome: string;
  tel: string;
  valor: string;
  tipo: string;
  lead: Record<string, unknown>;
  respostas: { pergunta: string; resposta: string }[];
  contexto: Record<string, unknown>;
  userAgent: string;
  crmOk: boolean | null; // null = ainda não se sabe; true/false = resultado do CRM principal
  ref: string | null;
};

/**
 * Grava o lead no armazém próprio. Devolve { id, novo }:
 *  - novo=true  → foi esta via a gravar (1.ª do envio duplo) → é altura de notificar
 *  - novo=false → já existia (2.ª via) → devolve o id existente, não duplica nem notifica
 * Devolve null se o armazém estiver desligado.
 */
export async function saveLead(
  rec: Omit<LeadRecord, "id" | "createdAt">,
): Promise<{ id: string; novo: boolean } | null> {
  if (!redis) return null;
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  // Deduplicação: o lead é enviado por duas vias (beacon + fetch) e pode ser repetido.
  // Só gravamos uma vez por assinatura (sessão + contacto + imóvel + valor) na última
  // hora; a 2.ª via recebe o id já existente, para o markCrm atualizar o registo certo.
  // SET NX é atómico, por isso mesmo chegando as duas ao mesmo tempo, só uma grava.
  const sessionId = String((rec.contexto as Record<string, unknown> | undefined)?.sessionId || "");
  const sig = `${sessionId}|${rec.tel}|${rec.valor}|${rec.tipo}|${rec.nome}`;
  const won = await redis.set(DEDUP(sig), id, { nx: true, ex: 3600 });
  if (won === null) {
    const existing = await redis.get<string>(DEDUP(sig));
    return existing ? { id: existing, novo: false } : null;
  }
  const full: LeadRecord = { ...rec, id, createdAt: new Date().toISOString() };
  const p = redis.multi();
  p.set(KEY(id), full);
  p.lpush(LIST, id);
  p.ltrim(LIST, 0, MAX - 1);
  await p.exec();
  return { id, novo: true };
}

/** Marca se o lead também chegou ao CRM principal (para a dupla verificação). */
export async function markCrm(id: string, crmOk: boolean, ref: string | null): Promise<void> {
  if (!redis) return;
  const rec = await redis.get<LeadRecord>(KEY(id));
  if (!rec) return;
  rec.crmOk = crmOk;
  rec.ref = ref;
  await redis.set(KEY(id), rec);
}

/** Lista os leads mais recentes do armazém próprio. */
export async function listLeads(limit = 200): Promise<LeadRecord[]> {
  if (!redis) return [];
  const ids = await redis.lrange(LIST, 0, limit - 1);
  if (!ids.length) return [];
  const recs = await redis.mget<LeadRecord[]>(...ids.map(KEY));
  return recs.filter((r): r is LeadRecord => !!r);
}

/** Quantos leads há no total no armazém. */
export async function countLeads(): Promise<number> {
  if (!redis) return 0;
  return redis.llen(LIST);
}
