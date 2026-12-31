import { NextResponse, after } from "next/server";
import { type Answers, visibleSteps, validateLead, digits } from "@/lib/form";
import { crm, crmOn, respostas } from "@/lib/crm";
import { saveLead, markCrm } from "@/lib/leads-store";
import { notifyLead } from "@/lib/notify";

export const runtime = "nodejs";
// Dá folga ao trabalho em segundo plano (CRM + aviso) depois da resposta rápida.
export const maxDuration = 30;

// Envia a candidatura ao CRM principal, com repetições (arranque a frio do Neon).
// O CRM deduplica, por isso repetir é seguro. Devolve se criou/encontrou a ficha.
async function enviarCrm(payload: string): Promise<{ crmOk: boolean; ref: string; erro: string }> {
  if (!crmOn()) return { crmOk: false, ref: "", erro: "crm" };
  let erro = "crm";
  for (let tentativa = 0; tentativa < 3; tentativa++) {
    try {
      const r = await crm("", { method: "POST", body: payload });
      const j = await r.json().catch(() => ({} as Record<string, unknown>));
      if (r.ok && j.accepted === true && typeof j.ref === "string" && j.ref) {
        return { crmOk: true, ref: j.ref, erro: "" };
      }
      if (r.status >= 400 && r.status < 500) { erro = "invalid"; break; }
    } catch { /* rede/timeout: volta a tentar */ }
    await new Promise((res) => setTimeout(res, 400 * (tentativa + 1)));
  }
  return { crmOk: false, ref: "", erro };
}

function montarAviso(lead: Answers): string {
  const zonaTxt = [lead.freguesia, lead.concelho].filter(Boolean).join(", ");
  const valorTxt = Number(digits(lead.valor)) ? `${Number(digits(lead.valor)).toLocaleString("pt-PT")} €` : "—";
  return [
    "🏠 Nova candidatura",
    `👤 ${lead.nome || "—"}`,
    `📞 +351 ${lead.tel}`,
    `🏷️ ${[lead.tipo, lead.tipologia].filter(Boolean).join(" ")}`,
    zonaTxt ? `📍 ${zonaTxt}` : "",
    `💶 ${valorTxt}`,
  ].filter(Boolean).join("\n");
}

export async function POST(req: Request) {
  let b: unknown;
  try {
    b = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "json" }, { status: 400 });
  }
  if (!b || typeof b !== "object" || Array.isArray(b)) return NextResponse.json({ ok: false, error: "invalid" }, { status: 422 });
  const input = b as Record<string, unknown>;
  // Se o visitante mudou de ramo, não enviar as respostas já ocultas.
  const lead: Answers = {};
  const steps = visibleSteps({ tipo: typeof input.tipo === "string" ? input.tipo : "" });
  for (const { fields } of steps) for (const { k } of fields) {
    const v = input[k];
    if (typeof v === "string") lead[k] = v.trim().slice(0, 200);
    else if (Array.isArray(v)) lead[k] = v.filter((x): x is string => typeof x === "string").slice(0, 20);
  }
  if (!validateLead(lead) || !Number.isSafeInteger(Number(digits(lead.valor)))) {
    return NextResponse.json({ ok: false, error: "invalid" }, { status: 422 });
  }
  lead.tel = digits(lead.tel);
  lead.valor = digits(lead.valor);
  const contexto: Record<string, string | boolean> = { videoDesbloqueado: input.videoDesbloqueado === true };
  // sessionId do visitante: liga o lead à sessão, para o CRM saber que esta
  // candidatura já virou ficha (e não a mostrar como "inacabada").
  if (typeof input.sessionId === "string" && input.sessionId.trim()) {
    contexto.sessionId = input.sessionId.replace(/[^\w.-]/g, "").slice(0, 80);
  }
  for (const k of ["utm_source", "utm_campaign", "utm_medium", "utm_content", "utm_term"]) {
    const v = input[k];
    if (typeof v === "string" && v.trim()) contexto[k] = v.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 180);
  }

  const qa = respostas(lead);
  const payload = JSON.stringify({ action: "candidatura", lead, respostas: qa, contexto });

  // ARMAZÉM PRÓPRIO primeiro: grava o lead no nosso store (Vercel KV) ANTES de tudo.
  // É a captura garantida — se o CRM estiver em baixo ou a rede falhar, o lead fica cá
  // e aparece em /angariar/crm. Zero perdas.
  let kv: { id: string; novo: boolean } | null = null;
  try {
    kv = await saveLead({
      nome: String(lead.nome ?? ""),
      tel: String(lead.tel ?? ""),
      valor: String(lead.valor ?? ""),
      tipo: String(lead.tipo ?? ""),
      lead,
      respostas: qa,
      contexto,
      userAgent: (req.headers.get("user-agent") || "").slice(0, 300),
      crmOk: null,
      ref: null,
    });
  } catch { /* o armazém nunca pode fazer cair o envio */ }

  // Se o lead está seguro no armazém, confirma JÁ ao visitante (resposta rápida) e trata
  // do CRM principal e do aviso em SEGUNDO PLANO. Assim o "Candidatura enviada!" só aparece
  // depois de o lead estar MESMO guardado — nunca um falso sucesso.
  if (kv) {
    const guardado = kv;
    after(async () => {
      // Aviso imediato no telemóvel (o lead já está seguro).
      if (guardado.novo) { try { await notifyLead(montarAviso(lead)); } catch {} }
      // Cria a ficha no CRM principal (com repetições) e anota o resultado no armazém.
      const { crmOk, ref } = await enviarCrm(payload);
      try { await markCrm(guardado.id, crmOk, ref || null); } catch {}
      // Se não chegou ao CRM, avisa para se ir buscar ao /angariar/crm (não se perde).
      if (guardado.novo && !crmOk) {
        try { await notifyLead(`⚠️ O lead de ${lead.nome || "—"} (+351 ${lead.tel}) está guardado mas NÃO chegou ao CRM principal. Vê em /angariar/crm.`); } catch {}
      }
    });
    return NextResponse.json({ ok: true, ref: guardado.id, stored: "kv" });
  }

  // Sem armazém (KV não configurado): tem de confirmar pelo CRM antes de responder,
  // para nunca mostrar "enviada" sem o lead estar guardado em lado nenhum.
  const { crmOk, ref, erro } = await enviarCrm(payload);
  if (crmOk) {
    try { await notifyLead(montarAviso(lead)); } catch {}
    return NextResponse.json({ ok: true, ref });
  }
  return NextResponse.json({ ok: false, error: erro }, { status: 502 });
}
