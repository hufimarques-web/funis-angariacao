import { NextResponse } from "next/server";
import { type Answers, visibleSteps, validateLead, digits } from "@/lib/form";
import { crm, crmOn, respostas } from "@/lib/crm";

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

  if (!crmOn()) return NextResponse.json({ ok: false, error: "crm" }, { status: 503 });
  const payload = JSON.stringify({ action: "candidatura", lead, respostas: respostas(lead), contexto });
  // Tenta várias vezes: o CRM (serverless/Neon) pode arrancar a frio e falhar à primeira.
  // Sem isto, um lead válido perdia-se por um timeout transitório. O CRM deduplica, por
  // isso repetir é seguro.
  let erro = "crm";
  for (let tentativa = 0; tentativa < 3; tentativa++) {
    try {
      const r = await crm("", { method: "POST", body: payload });
      const j = await r.json().catch(() => ({} as Record<string, unknown>));
      if (r.ok && j.accepted === true && typeof j.ref === "string" && j.ref) {
        return NextResponse.json({ ok: true, ref: j.ref });
      }
      // Erro 4xx (lead inválido) não melhora com repetição.
      if (r.status >= 400 && r.status < 500) { erro = "invalid"; break; }
    } catch { /* rede/timeout: volta a tentar */ }
    await new Promise((res) => setTimeout(res, 400 * (tentativa + 1)));
  }
  return NextResponse.json({ ok: false, error: erro }, { status: 502 });
}
