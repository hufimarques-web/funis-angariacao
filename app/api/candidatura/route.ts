import { NextResponse } from "next/server";
import { type Answers, visibleSteps, validateLead, digits } from "@/lib/form";
import { crm, crmOn, respostas } from "@/lib/crm";
import { saveLead, markCrm } from "@/lib/leads-store";
import { notifyLead } from "@/lib/notify";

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

  // ARMAZÉM PRÓPRIO primeiro: grava o lead no nosso store (Vercel KV) ANTES de falar com
  // o CRM. Se o CRM estiver em baixo, a rede falhar ou a função for cortada, o lead fica
  // cá à mesma e aparece em /angariar/crm. É a dupla verificação pedida — zero perdas.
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

  // Agora o CRM principal. Tenta várias vezes: o CRM (serverless/Neon) pode arrancar a
  // frio e falhar à primeira. O CRM deduplica, por isso repetir é seguro.
  let crmOk = false;
  let ref = "";
  let erro = "crm";
  if (crmOn()) {
    const payload = JSON.stringify({ action: "candidatura", lead, respostas: qa, contexto });
    for (let tentativa = 0; tentativa < 3; tentativa++) {
      try {
        const r = await crm("", { method: "POST", body: payload });
        const j = await r.json().catch(() => ({} as Record<string, unknown>));
        if (r.ok && j.accepted === true && typeof j.ref === "string" && j.ref) {
          crmOk = true; ref = j.ref; break;
        }
        // Erro 4xx (lead inválido) não melhora com repetição.
        if (r.status >= 400 && r.status < 500) { erro = "invalid"; break; }
      } catch { /* rede/timeout: volta a tentar */ }
      await new Promise((res) => setTimeout(res, 400 * (tentativa + 1)));
    }
  }

  // Anota no armazém se o lead também chegou ao CRM principal (para comparar os dois).
  if (kv) { try { await markCrm(kv.id, crmOk, ref || null); } catch {} }

  // Aviso no telemóvel (tipo Shopify), só uma vez por lead — a 2.ª via do envio duplo
  // não é "nova", por isso não repete. Best-effort: nunca faz cair o envio.
  if (kv?.novo) {
    const zonaTxt = [lead.freguesia, lead.concelho].filter(Boolean).join(", ");
    const valorTxt = Number(digits(lead.valor)) ? `${Number(digits(lead.valor)).toLocaleString("pt-PT")} €` : "—";
    const linhas = [
      `🏠 Nova candidatura${crmOk ? "" : " ⚠️ (só no armazém — ver no /angariar/crm)"}`,
      `👤 ${lead.nome || "—"}`,
      `📞 +351 ${lead.tel}`,
      `🏷️ ${[lead.tipo, lead.tipologia].filter(Boolean).join(" ")}`,
      zonaTxt ? `📍 ${zonaTxt}` : "",
      `💶 ${valorTxt}`,
    ].filter(Boolean);
    try { await notifyLead(linhas.join("\n")); } catch {}
  }

  // Sucesso se o lead ficou guardado em QUALQUER sítio seguro (CRM ou armazém próprio).
  if (crmOk) return NextResponse.json({ ok: true, ref });
  if (kv) return NextResponse.json({ ok: true, ref: kv.id, stored: "kv" });
  return NextResponse.json({ ok: false, error: erro }, { status: 502 });
}
