import { NextResponse } from "next/server";
import { listLeads, countLeads, kvOn } from "@/lib/leads-store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Mini-CRM do funil: só com a password FUNNEL_CRM_PASS (definida na Vercel).
// Protege dados pessoais (telemóveis) — sem password configurada, não serve nada.
function ok(req: Request): boolean {
  const pass = process.env.FUNNEL_CRM_PASS;
  if (!pass || pass.length < 6) return false;
  const given =
    req.headers.get("x-crm-key") ||
    new URL(req.url).searchParams.get("key") ||
    "";
  // comparação de tempo constante
  if (given.length !== pass.length) return false;
  let diff = 0;
  for (let i = 0; i < pass.length; i++) diff |= given.charCodeAt(i) ^ pass.charCodeAt(i);
  return diff === 0;
}

export async function GET(req: Request) {
  if (!process.env.FUNNEL_CRM_PASS) {
    return NextResponse.json({ ok: false, error: "no-pass" }, { status: 503 });
  }
  if (!ok(req)) return NextResponse.json({ ok: false, error: "auth" }, { status: 401 });
  if (!kvOn()) return NextResponse.json({ ok: false, error: "no-store" }, { status: 503 });
  const [leads, total] = await Promise.all([listLeads(300), countLeads()]);
  return NextResponse.json({ ok: true, total, leads });
}
