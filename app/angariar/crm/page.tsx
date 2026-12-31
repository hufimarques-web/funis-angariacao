"use client";

import { useCallback, useEffect, useState } from "react";

type Lead = {
  id: string;
  createdAt: string;
  nome: string;
  tel: string;
  valor: string;
  tipo: string;
  respostas: { pergunta: string; resposta: string }[];
  contexto: Record<string, unknown>;
  userAgent: string;
  crmOk: boolean | null;
  ref: string | null;
};

const KEYNAME = "qamar-crm-key";

function quando(iso: string): string {
  const d = new Date(iso);
  const min = Math.round((Date.now() - d.getTime()) / 60000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  const dias = Math.round(h / 24);
  if (dias < 30) return `há ${dias} dia${dias > 1 ? "s" : ""}`;
  return d.toLocaleDateString("pt-PT");
}

function eur(v: string): string {
  const n = Number(String(v).replace(/\D/g, ""));
  return n ? n.toLocaleString("pt-PT") + " €" : "—";
}

function tel351(t: string): string {
  const d = String(t).replace(/\D/g, "");
  return d ? "+351 " + d : "—";
}

export default function MiniCrm() {
  const [key, setKey] = useState("");
  const [input, setInput] = useState("");
  const [leads, setLeads] = useState<Lead[]>([]);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState<"idle" | "loading" | "ok" | "auth" | "nopass" | "nostore" | "erro">("idle");
  const [open, setOpen] = useState<Record<string, boolean>>({});

  const load = useCallback(async (k: string) => {
    setStatus("loading");
    try {
      const r = await fetch("/api/leads", { headers: { "x-crm-key": k }, cache: "no-store" });
      if (r.status === 401) { setStatus("auth"); return; }
      if (r.status === 503) {
        const j = await r.json().catch(() => ({}));
        setStatus(j.error === "no-pass" ? "nopass" : "nostore");
        return;
      }
      if (!r.ok) { setStatus("erro"); return; }
      const j = await r.json();
      setLeads(j.leads || []);
      setTotal(j.total || 0);
      setStatus("ok");
      localStorage.setItem(KEYNAME, k);
      setKey(k);
    } catch {
      setStatus("erro");
    }
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem(KEYNAME);
    if (saved) { setInput(saved); load(saved); }
  }, [load]);

  const sair = () => { localStorage.removeItem(KEYNAME); setKey(""); setLeads([]); setStatus("idle"); };

  // ---- ecrã de password ----
  if (status !== "ok") {
    return (
      <main style={S.wrap}>
        <div style={S.card}>
          <div style={S.brand}>QAMAR · Funil</div>
          <h1 style={S.h1}>Mini-CRM</h1>
          <p style={S.sub}>Dupla verificação dos leads — guardados no armazém próprio do funil.</p>
          <form onSubmit={(e) => { e.preventDefault(); load(input); }} style={{ display: "grid", gap: 12 }}>
            <input
              type="password"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Password"
              autoFocus
              style={S.input}
            />
            <button type="submit" style={S.cta} disabled={status === "loading"}>
              {status === "loading" ? "A entrar…" : "Entrar"}
            </button>
          </form>
          {status === "auth" && <p style={S.err}>Password errada.</p>}
          {status === "erro" && <p style={S.err}>Erro de ligação. Tenta outra vez.</p>}
          {status === "nopass" && <p style={S.err}>Falta definir a variável FUNNEL_CRM_PASS na Vercel.</p>}
          {status === "nostore" && <p style={S.err}>Armazém (KV) não ligado na Vercel.</p>}
        </div>
      </main>
    );
  }

  // ---- lista de leads ----
  const semCrm = leads.filter((l) => l.crmOk === false).length;
  return (
    <main style={S.wrap}>
      <div style={{ width: "100%", maxWidth: 680 }}>
        <div style={S.top}>
          <div>
            <div style={S.brand}>QAMAR · Funil</div>
            <h1 style={{ ...S.h1, marginBottom: 2 }}>Mini-CRM</h1>
            <p style={S.sub}>{total} lead{total === 1 ? "" : "s"} no armazém próprio{semCrm > 0 ? ` · ${semCrm} não chegaram ao CRM principal` : ""}</p>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={() => load(key)} style={S.ghost}>Atualizar</button>
            <button onClick={sair} style={S.ghost}>Sair</button>
          </div>
        </div>

        {leads.length === 0 && <p style={{ ...S.sub, marginTop: 24 }}>Ainda não há leads guardados.</p>}

        <div style={{ display: "grid", gap: 12, marginTop: 16 }}>
          {leads.map((l) => {
            const d = String(l.tel).replace(/\D/g, "");
            const isOpen = !!open[l.id];
            return (
              <div key={l.id} style={S.lead}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10 }}>
                  <div style={{ fontWeight: 600, fontSize: 17 }}>{l.nome || "(sem nome)"}</div>
                  <div style={{ fontSize: 13, color: "#B9A98E", whiteSpace: "nowrap" }}>{quando(l.createdAt)}</div>
                </div>
                <div style={{ fontSize: 14, color: "#D9CBB4", marginTop: 2 }}>
                  {l.tipo || "—"} · {eur(l.valor)}
                </div>
                <div style={{ fontSize: 15, marginTop: 8 }}>{tel351(l.tel)}</div>

                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
                  {d && <a href={`tel:+351${d}`} style={S.pillBtn}>Ligar</a>}
                  {d && <a href={`https://wa.me/351${d}`} target="_blank" rel="noopener" style={{ ...S.pillBtn, background: "#1f7a4d", borderColor: "#1f7a4d", color: "#fff" }}>WhatsApp</a>}
                  <span style={{ ...S.badge, ...(l.crmOk === true ? S.badgeOk : l.crmOk === false ? S.badgeWarn : S.badgeMute) }}>
                    {l.crmOk === true ? "✓ no CRM principal" : l.crmOk === false ? "⚠ só aqui" : "· estado desconhecido"}
                  </span>
                  <button onClick={() => setOpen((o) => ({ ...o, [l.id]: !o[l.id] }))} style={S.ghostSm}>
                    {isOpen ? "Esconder respostas" : "Ver respostas"}
                  </button>
                </div>

                {isOpen && (
                  <div style={{ marginTop: 12, borderTop: "1px solid rgba(249,247,242,.12)", paddingTop: 12, display: "grid", gap: 8 }}>
                    {l.respostas?.map((r, i) => (
                      <div key={i} style={{ fontSize: 14 }}>
                        <span style={{ color: "#B9A98E" }}>{r.pergunta}: </span>
                        <span>{r.resposta}</span>
                      </div>
                    ))}
                    {(() => {
                      const utm = Object.entries(l.contexto || {}).filter(([k]) => k.startsWith("utm_"));
                      return utm.length ? (
                        <div style={{ fontSize: 12.5, color: "#9d8e74", marginTop: 4 }}>
                          {utm.map(([k, v]) => `${k.replace("utm_", "")}: ${v}`).join(" · ")}
                        </div>
                      ) : null;
                    })()}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </main>
  );
}

const S: Record<string, React.CSSProperties> = {
  wrap: {
    minHeight: "100dvh", background: "#17110C", color: "#F4ECDF",
    fontFamily: "var(--font-sans, system-ui, sans-serif)",
    display: "flex", justifyContent: "center", alignItems: "flex-start",
    padding: "32px 18px 60px",
  },
  card: { width: "100%", maxWidth: 360, marginTop: "12vh", display: "grid", gap: 6 },
  brand: { fontSize: 12, letterSpacing: ".18em", color: "#B08E66", fontWeight: 600 },
  h1: { fontSize: 30, fontWeight: 600, margin: "6px 0 0", fontFamily: "var(--font-display, inherit)" },
  sub: { fontSize: 14, color: "#B9A98E", margin: "0 0 14px", lineHeight: 1.5 },
  input: {
    width: "100%", minHeight: 52, padding: "0 16px", borderRadius: 14, fontSize: 16,
    background: "rgba(249,247,242,.06)", border: "1px solid rgba(249,247,242,.2)", color: "#F4ECDF",
  },
  cta: {
    minHeight: 52, borderRadius: 14, border: "none", cursor: "pointer", fontSize: 16, fontWeight: 600,
    background: "#F4ECDF", color: "#1E1610", touchAction: "manipulation",
  },
  err: { fontSize: 13.5, color: "#E6A98A", margin: "10px 0 0" },
  top: { display: "flex", justifyContent: "space-between", gap: 12, alignItems: "flex-start", flexWrap: "wrap" },
  ghost: {
    padding: "8px 14px", borderRadius: 999, cursor: "pointer", fontSize: 13.5,
    background: "rgba(249,247,242,.07)", border: "1px solid rgba(249,247,242,.18)", color: "#F4ECDF", touchAction: "manipulation",
  },
  ghostSm: {
    padding: "7px 12px", borderRadius: 999, cursor: "pointer", fontSize: 13,
    background: "transparent", border: "1px solid rgba(249,247,242,.18)", color: "#D9CBB4", touchAction: "manipulation",
  },
  lead: {
    borderRadius: 18, padding: 16,
    background: "rgba(249,247,242,.04)", border: "1px solid rgba(249,247,242,.12)",
  },
  pillBtn: {
    padding: "8px 16px", borderRadius: 999, fontSize: 14, fontWeight: 600, textDecoration: "none",
    background: "rgba(249,247,242,.08)", border: "1px solid rgba(249,247,242,.2)", color: "#F4ECDF", touchAction: "manipulation",
  },
  badge: { padding: "6px 12px", borderRadius: 999, fontSize: 12.5, fontWeight: 600, alignSelf: "center" },
  badgeOk: { background: "rgba(31,122,77,.22)", border: "1px solid rgba(31,122,77,.5)", color: "#8fe0b4" },
  badgeWarn: { background: "rgba(200,120,60,.2)", border: "1px solid rgba(200,120,60,.5)", color: "#e6b48a" },
  badgeMute: { background: "rgba(249,247,242,.06)", border: "1px solid rgba(249,247,242,.18)", color: "#B9A98E" },
};
