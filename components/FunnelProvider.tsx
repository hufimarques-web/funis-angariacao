"use client";

import type { Answers } from "@/lib/form";
import { createContext, useCallback, useContext, useEffect, useState } from "react";

// Todas as respostas da candidatura (ver lib/form.ts), com os campos que as páginas seguintes usam.
export type Lead = Answers & { nome: string; tel: string; concelho: string };

export type Booking = { kind: "visita"; when: string } | { kind: "chamada" } | null;

// Segundos de vídeo que o proprietário tem de ver antes de se candidatar.
export const UNLOCK_AT = 30;

type Funnel = {
  base: string; // caminho-base deste funil, ex. "/angariar" — usado na navegação e nas chaves de sessão
  lead: Lead | null;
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
  const [lead, setLead] = useState<Lead | null>(null);
  const [booking, setBooking] = useState<Booking>(null);
  const [watched, setWatched] = useState(0);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const v = Number(sessionStorage.getItem(KEY) || 0);
    if (v) setWatched(v);
    setReady(true);
  }, [KEY]);

  const addWatched = useCallback((s: number) => {
    setWatched((w) => {
      const n = Math.min(UNLOCK_AT, w + s);
      try { sessionStorage.setItem(KEY, String(n)); } catch {}
      return n;
    });
  }, [KEY]);

  return (
    <Ctx.Provider value={{ base, lead, setLead, booking, setBooking, watched, addWatched, unlocked: watched >= UNLOCK_AT, ready }}>
      {children}
    </Ctx.Provider>
  );
}

export function useFunnel() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useFunnel fora do FunnelProvider");
  return c;
}
