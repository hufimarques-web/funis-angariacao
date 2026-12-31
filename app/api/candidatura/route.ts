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
  try {
    const r = await crm("", { method: "POST", body: JSON.stringify({ action: "candidatura", lead, respostas: respostas(lead), contexto }) });
    const j = await r.json();
    if (!r.ok || j.accepted !== true || typeof j.ref !== "string" || !j.ref) throw new Error();
    return NextResponse.json({ ok: true, ref: j.ref });
  } catch {
    return NextResponse.json({ ok: false, error: "crm" }, { status: 502 });
  }
}
