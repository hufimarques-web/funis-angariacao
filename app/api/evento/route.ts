import { NextResponse } from "next/server";
import { crm, crmOn } from "@/lib/crm";

// Medição de profundidade do funil (página e vídeo). Sinais anónimos, sem dados pessoais.
// O navegador envia aqui; o servidor reencaminha ao CRM com o segredo. Nunca falha para o visitante.
const EVENTS = new Set([
  "PageView", "VideoPlay", "VideoDesbloqueou", "VideoProgresso",
  "AbriuCandidatura", "CandidaturaPasso", "Lead", "AbriuMarcacao", "Schedule", "PediuChamada", "Confirmacao",
]);

const ok = () => new NextResponse(null, { status: 204 });

export async function POST(req: Request) {
  let b: Record<string, unknown>;
  try {
    const text = await req.text();
    if (text.length > 8000) return ok();
    b = JSON.parse(text);
  } catch {
    return ok();
  }
  if (!b || typeof b !== "object") return ok();
  const event = typeof b.event === "string" ? b.event : "";
  if (!EVENTS.has(event)) return ok();
  if (!crmOn()) return ok();

  const whole = (v: unknown, max: number): number | undefined => {
    const n = Math.round(Number(v));
    return Number.isFinite(n) && n >= 0 && n <= max ? n : undefined;
  };
  const utm: Record<string, string> = {};
  const src = (b.utm && typeof b.utm === "object" ? b.utm : {}) as Record<string, unknown>;
  for (const k of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"]) {
    const v = src[k];
    if (typeof v === "string" && v.trim()) utm[k] = v.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 180);
  }
  // Respostas já dadas (candidaturas inacabadas): lista de pergunta/resposta.
  const dados = Array.isArray(b.dados)
    ? b.dados
        .filter((r): r is Record<string, unknown> => !!r && typeof r === "object")
        .slice(0, 40)
        .map((r) => ({
          pergunta: typeof r.pergunta === "string" ? r.pergunta.replace(/[\u0000-\u001f]/g, " ").slice(0, 200) : "",
          resposta: typeof r.resposta === "string" ? r.resposta.replace(/[\u0000-\u001f]/g, " ").slice(0, 400) : "",
        }))
        .filter((r) => r.pergunta && r.resposta)
    : [];
  const payload = {
    action: "evento",
    event,
    sessionId: typeof b.sessionId === "string" ? b.sessionId.slice(0, 60) : "",
    funil: typeof b.funil === "string" ? b.funil.slice(0, 40) : "angariar",
    step: whole(b.step, 60),
    stepId: typeof b.stepId === "string" ? b.stepId.slice(0, 40) : "",
    total: whole(b.total, 60),
    percent: whole(b.percent, 100),
    seconds: whole(b.seconds, 100000),
    dados,
    utm,
  };
  try {
    await crm("", { method: "POST", body: JSON.stringify(payload) });
  } catch {
    // Telemetria: um falhanço nunca afeta o visitante.
  }
  return ok();
}
