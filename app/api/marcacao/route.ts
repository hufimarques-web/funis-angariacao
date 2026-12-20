import { NextResponse } from "next/server";
import { isoDia } from "@/lib/agenda";
import { crm, crmOn } from "@/lib/crm";

export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  const ref = typeof b?.ref === "string" ? b.ref.trim() : "";
  if (!ref || ref.length > 120) return NextResponse.json({ ok: false, error: "ref" }, { status: 422 });
  const chamada = b.action === "chamada";
  const { data, hora } = b;
  if (!chamada && (typeof data !== "string" || typeof hora !== "string" || !isoDia.test(data) || !/^\d{2}:\d{2}$/.test(hora))) {
    return NextResponse.json({ ok: false, error: "invalid" }, { status: 422 });
  }

  if (!crmOn()) return NextResponse.json({ ok: false, error: "crm" }, { status: 503 });
  try {
    const body = chamada ? { action: "chamada", ref } : { action: "marcacao", ref, data, hora };
    const r = await crm("", { method: "POST", body: JSON.stringify(body) });
    const j = await r.json();
    if (r.status === 409) {
      const existing = j.error === "Já existe uma avaliação marcada.";
      return NextResponse.json({ ok: false, error: existing ? "marcada" : "ocupado" }, { status: 409 });
    }
    if (!r.ok || j.accepted !== true) throw new Error();
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false, error: "crm" }, { status: 502 });
  }
}
