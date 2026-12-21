// Eventos de medição (Meta Pixel). Seguros sem o pixel carregado e no servidor.
type Params = Record<string, unknown>;

function getFbq(): ((...a: unknown[]) => void) | undefined {
  if (typeof window === "undefined") return undefined;
  const f = (window as Window & { fbq?: (...a: unknown[]) => void }).fbq;
  return typeof f === "function" ? f : undefined;
}

// Evento personalizado (aparece no Gestor de Eventos do Meta como custom).
export function track(event: string, params: Params = {}) {
  try { getFbq()?.("trackCustom", event, params); } catch {}
}

// Evento padrão do Meta (Lead, Schedule, …).
export function trackStd(event: string, params: Params = {}) {
  try { getFbq()?.("track", event, params); } catch {}
}
