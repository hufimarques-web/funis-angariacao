// Eventos de medição: Meta Pixel (no navegador) + CRM (profundidade do funil, via /api/evento).
// Tudo seguro sem o pixel carregado e no servidor.
type Params = Record<string, unknown>;

function getFbq(): ((...a: unknown[]) => void) | undefined {
  if (typeof window === "undefined") return undefined;
  const f = (window as Window & { fbq?: (...a: unknown[]) => void }).fbq;
  return typeof f === "function" ? f : undefined;
}

// Identificador anónimo da sessão (só para ligar os marcos do mesmo visitante).
export function sid(): string {
  if (typeof window === "undefined") return "";
  try {
    let v = sessionStorage.getItem("qamar-sid");
    if (!v) {
      v = (crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`);
      sessionStorage.setItem("qamar-sid", v);
    }
    return v;
  } catch { return ""; }
}

// UTM da primeira visita da sessão (guardado para acompanhar cada marco).
function utm(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const cached = sessionStorage.getItem("qamar-utm");
    if (cached) return JSON.parse(cached);
    const p = new URLSearchParams(window.location.search);
    const out: Record<string, string> = {};
    for (const k of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"]) {
      const v = p.get(k);
      if (v) out[k] = v.slice(0, 180);
    }
    sessionStorage.setItem("qamar-utm", JSON.stringify(out));
    return out;
  } catch { return {}; }
}

// Envia o marco ao CRM (profundidade). Nunca lança nem bloqueia o visitante.
function sendCrm(event: string, p: Params) {
  if (typeof window === "undefined") return;
  try {
    const funil = String(p.funil ?? p.content_name ?? "angariar").replace(/^\//, "") || "angariar";
    const num = (v: unknown) => (typeof v === "number" || (typeof v === "string" && v !== "") ? Number(v) : undefined);
    const payload = {
      event,
      sessionId: sid(),
      funil,
      step: num(p.passo),
      stepId: typeof p.id === "string" ? p.id : undefined,
      total: num(p.total),
      percent: num(p.percent),
      seconds: num(p.segundos),
      // Respostas já dadas (só para o CRM, para ver as candidaturas inacabadas).
      dados: Array.isArray(p.dados) ? p.dados.slice(0, 40) : undefined,
      utm: utm(),
    };
    const body = JSON.stringify(payload);
    if (navigator.sendBeacon) {
      navigator.sendBeacon("/api/evento", new Blob([body], { type: "application/json" }));
    } else {
      fetch("/api/evento", { method: "POST", body, keepalive: true, headers: { "Content-Type": "application/json" } }).catch(() => {});
    }
  } catch {}
}

// Evento personalizado (aparece no Gestor de Eventos do Meta como custom) + CRM.
export function track(event: string, params: Params = {}) {
  try { getFbq()?.("trackCustom", event, params); } catch {}
  sendCrm(event, params);
}

// Progresso no quiz: marco do passo para a Meta (sem respostas) e, para o CRM,
// também as respostas já dadas — para a equipa ver as candidaturas inacabadas.
export function trackProgress(p: { passo: number; id: string; total: number; funil: string; dados: { pergunta: string; resposta: string }[] }) {
  try { getFbq()?.("trackCustom", "CandidaturaPasso", { passo: p.passo, id: p.id, total: p.total, funil: p.funil }); } catch {}
  sendCrm("CandidaturaPasso", p);
}

// Evento padrão do Meta (Lead, Schedule, …) + CRM.
export function trackStd(event: string, params: Params = {}) {
  try { getFbq()?.("track", event, params); } catch {}
  sendCrm(event, params);
}

// Topo do funil: conta uma visita por sessão (o Pixel trata do PageView do Meta).
export function trackLanding(funil: string) {
  if (typeof window === "undefined") return;
  try {
    const key = `qamar-pv:${funil}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    sendCrm("PageView", { funil });
  } catch {}
}
