"use client";

import type { Answers } from "@/lib/form";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { trackLanding } from "@/lib/track";

// Todas as respostas da candidatura (ver lib/form.ts), com os campos que as páginas seguintes usam.
export type Lead = Answers & { nome: string; tel: string; concelho: string };

export type Booking = { kind: "visita"; when: string } | { kind: "chamada" } | null;

// Segundos de vídeo que o proprietário tem de ver antes de se candidatar.
export const UNLOCK_AT = 30;

type Funnel = {
  base: string; // caminho-base deste funil, ex. "/angariar" — usado na navegação e nas chaves de sessão
  lead: Lead | null;
  reference: string;
  campaign: Record<string, string>;
  setLead: (l: Lead) => void;
  booking: Booking;
  setBooking: (b: Booking) => void;
  watched: number;
  addWatched: (s: number) => void;
  unlocked: boolean;
  ready: boolean;
};

const Ctx = createContext<Funnel | null>(null);

// Guarda as respostas entre passos. O tempo de vídeo visto fica na sessão do browser.
// `base` isola cada funil (navegação e armazenamento) para poderem coexistir no mesmo site.
export function FunnelProvider({ base, children }: { base: string; children: React.ReactNode }) {
  const KEY = `qamar-vsl-visto:${base}`;
  const [lead, updateLead] = useState<Lead | null>(null);
  const [booking, updateBooking] = useState<Booking>(null);
  const [watched, setWatched] = useState(0);
  const [ready, setReady] = useState(false);

  const [reference, setReference] = useState("");
  const [campaign, setCampaign] = useState<Record<string, string>>({});
  const receipt = `qamar-pedido:${base}`;
  function setLead(value: Lead) {
    const ref = String(value.ref || "");
    updateLead(value);
    setReference(ref);
    updateBooking(null);
    try { sessionStorage.setItem(receipt, JSON.stringify({ ref, at: Date.now() })); } catch {}
  }
  function setBooking(value: Booking) {
    updateBooking(value);
    try { sessionStorage.setItem(receipt, JSON.stringify({ ref: reference, booking: value, at: Date.now() })); } catch {}
  }
  useEffect(() => {
    // O funil abre sempre no topo (sem restaurar o scroll anterior).
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    window.scrollTo(0, 0);
    const params = new URLSearchParams(location.search);
    const tags: Record<string, string> = {};
    for (const key of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"]) {
      const value = params.get(key);
      if (value) tags[key] = value.slice(0, 180);
    }
    const source = `qamar-origem:${base}`;
    try {
      if (Object.keys(tags).length) sessionStorage.setItem(source, JSON.stringify(tags));
      else Object.assign(tags, JSON.parse(sessionStorage.getItem(source) || "{}"));
      const v = Number(sessionStorage.getItem(KEY) || 0);
      if (v) setWatched(v);
      // Não guardar a ficha de contacto depois da submissão.
      const saved = JSON.parse(sessionStorage.getItem(receipt) || "null");
      if (typeof saved?.ref === "string" && Date.now() - saved.at < 86400000) {
        setReference(saved.ref);
        if (saved.booking?.kind === "chamada" || (saved.booking?.kind === "visita" && typeof saved.booking.when === "string")) {
          updateBooking(saved.booking);
        }
      } else sessionStorage.removeItem(receipt);
    } catch {}
    setCampaign(tags);
    setReady(true);
    trackLanding(base.replace(/^\//, ""));
  }, [KEY, base, receipt]);

  const addWatched = useCallback((s: number) => {
    setWatched((w) => {
      const n = Math.min(UNLOCK_AT, w + s);
      try { sessionStorage.setItem(KEY, String(n)); } catch {}
      return n;
    });
  }, [KEY]);

  return (
    <Ctx.Provider value={{ base, lead, reference, campaign, setLead, booking, setBooking, watched, addWatched, unlocked: watched >= UNLOCK_AT, ready }}>
      {children}
    </Ctx.Provider>
  );
}

export function useFunnel() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useFunnel fora do FunnelProvider");
  return c;
}
