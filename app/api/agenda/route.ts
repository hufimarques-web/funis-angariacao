import { NextResponse } from "next/server";
import { isoDia } from "@/lib/agenda";
import { crm, crmOn } from "@/lib/crm";

// Horas livres da equipa (vêm da agenda do CRM). ?desde=AAAA-MM-DD
export async function GET(req: Request) {
  const desde = new URL(req.url).searchParams.get("desde") ?? "";
  if (!isoDia.test(desde)) return NextResponse.json({ ok: false, error: "desde" }, { status: 400 });
  const diff = (Date.parse(desde) - Date.now()) / 864e5;
  if (diff < -2 || diff > 60) return NextResponse.json({ ok: false, error: "desde" }, { status: 400 });

  const headers = { "Cache-Control": "no-store" };
  if (!crmOn()) return NextResponse.json({ ok: false, error: "crm" }, { status: 503, headers });

  try {
    const r = await crm(`?desde=${desde}`);
    const j = await r.json();
    if (!r.ok || !Array.isArray(j.dias)) throw new Error();
    return NextResponse.json({ ok: true, exemplo: false, dias: j.dias }, { headers });
  } catch {
    return NextResponse.json({ ok: false, error: "crm" }, { status: 502, headers });
  }
}
