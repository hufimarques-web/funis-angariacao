"use client";

import { useEffect, useRef, useState } from "react";
import { UNLOCK_AT, useFunnel } from "./FunnelProvider";
import { track } from "@/lib/track";

// VSL de produção. Em produção o ficheiro fica no Vercel Blob:
// define NEXT_PUBLIC_VSL_URL com o URL do Blob. Local usa public/vsl.mp4.
// Capa em public/vsl-capa.jpg.
const VIDEO_SRC: string = process.env.NEXT_PUBLIC_VSL_URL || "/vsl.mp4";

export default function Video() {
  const { addWatched } = useFunnel();
  const [muted, setMuted] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [needsTap, setNeedsTap] = useState(false); // autoplay bloqueado: mostra um toque para arrancar
  const vref = useRef<HTMLVideoElement>(null);
  const last = useRef<number | null>(null);
  const maxT = useRef(0); // ponto mais à frente já visto (não deixa saltar para além disto)
  const fired = useRef<Set<string>>(new Set()); // marcos de medição já enviados

  // Tenta arrancar/retomar. Se o browser recusar (autoplay bloqueado), mostra o toque para ver.
  function tryPlay() {
    const v = vref.current;
    if (!v) return;
    const p = v.play();
    if (p && typeof p.then === "function") {
      p.then(() => setNeedsTap(false)).catch(() => setNeedsTap(true));
    }
  }

  // Arranca sozinho em mudo (autoplay com som é bloqueado pelos browsers) e ativa o som
  // logo no primeiro gesto da pessoa em qualquer parte da página (mexer, scroll, toque).
  useEffect(() => {
    const v = vref.current;
    if (!v) return;
    // Browsers in-app (Instagram, Facebook, TikTok) só deixam arrancar sozinho em mudo e inline,
    // e às vezes o atributo `muted` não vem no HTML inicial — garantimo-lo aqui antes de tentar.
    v.muted = true;
    v.setAttribute("muted", "");
    v.setAttribute("webkit-playsinline", "true");
    tryPlay();
    // Alguns webviews só arrancam ao fim de um instante: tenta outra vez pouco depois.
    const kick = window.setTimeout(() => { if (vref.current?.paused) tryPlay(); }, 500);

    const events = ["pointerdown", "touchstart", "keydown", "scroll", "mousemove"];
    const remove = () => events.forEach((e) => window.removeEventListener(e, unmute));
    function unmute() {
      if (!vref.current) return;
      start(true); // 1.º gesto na página: arranca com som (mudo se o browser recusar)
      remove();
    }
    events.forEach((e) => window.addEventListener(e, unmute, { passive: true }));

    // Se o separador abriu em segundo plano, o browser adia o autoplay.
    // Tenta de novo quando a página fica visível, ganha foco ou é reaberta.
    const retry = () => { if (vref.current?.paused) tryPlay(); };
    const onVis = () => { if (document.visibilityState === "visible") retry(); };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("focus", retry);
    window.addEventListener("pageshow", retry);

    return () => {
      window.clearTimeout(kick);
      remove();
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("focus", retry);
      window.removeEventListener("pageshow", retry);
    };
  }, []);

  // Medição (Meta): envia cada marco uma só vez.
  function fireOnce(key: string, fn: () => void) {
    if (fired.current.has(key)) return;
    fired.current.add(key);
    fn();
  }

  // Conta só o tempo que corre de facto, regista o ponto máximo visto e envia marcos.
  function onTime(e: React.SyntheticEvent<HTMLVideoElement>) {
    const t = e.currentTarget.currentTime;
    if (last.current != null) {
      const d = t - last.current;
      if (d > 0 && d < 1.5) addWatched(d);
    }
    last.current = t;
    if (t > maxT.current) maxT.current = t;

    // Até onde a pessoa vê o vídeo (segundos + percentagem).
    if (t >= UNLOCK_AT) fireOnce("desbloqueou", () => track("VideoDesbloqueou", { segundos: UNLOCK_AT }));
    const dur = e.currentTarget.duration;
    if (dur && isFinite(dur)) {
      const pct = (t / dur) * 100;
      for (const m of [25, 50, 75, 95]) {
        if (pct >= m) fireOnce(`p${m}`, () => track("VideoProgresso", { percent: m, segundos: Math.round(t) }));
      }
    }
  }

  // Estilo VSL: não se pode andar para a frente. Saltar à frente volta ao ponto já visto.
  function noSkip(e: React.SyntheticEvent<HTMLVideoElement>) {
    const v = e.currentTarget;
    if (v.currentTime > maxT.current + 0.6) {
      v.currentTime = maxT.current;
    }
  }

  // Arranca o vídeo por gesto da pessoa (toque, scroll…). Tenta com som, porque é um gesto;
  // se o browser recusar o som (ou o aceitar e pausar logo, como alguns webviews fazem),
  // toca em mudo para nunca ficar preso. É o mesmo caminho para o toque e para o 1.º gesto.
  function start(withSound: boolean) {
    const v = vref.current;
    if (!v) return;
    setNeedsTap(false);
    if (withSound) { v.muted = false; setMuted(false); }
    const ensure = () => {
      const el = vref.current;
      if (!el || !el.paused) return; // já está a tocar
      el.muted = true;
      setMuted(true);
      el.play().catch(() => setNeedsTap(true));
    };
    const p = v.play();
    if (p && typeof p.catch === "function") p.catch(ensure);
    window.setTimeout(ensure, 300);
  }

  // Toque no vídeo: parado → arranca; a tocar em mudo → ativa o som; a tocar com som → pausa.
  function toggle() {
    const v = vref.current;
    if (!v) return;
    if (v.paused) { start(true); return; }
    if (muted) { v.muted = false; setMuted(false); return; }
    v.pause();
  }

  return (
    <div
      className="video vsl"
      onClick={toggle}
      role="button"
      tabIndex={0}
      aria-label={muted ? "Ativar o som do vídeo" : playing ? "Pausar o vídeo" : "Reproduzir o vídeo"}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          toggle();
        }
      }}
    >
      <video
        ref={vref}
        src={VIDEO_SRC}
        playsInline
        autoPlay
        muted
        preload="auto"
        poster="/vsl-capa.jpg"
        onTimeUpdate={onTime}
        onSeeking={noSkip}
        onSeeked={noSkip}
        onLoadedData={() => { if (vref.current?.paused) tryPlay(); }}
        onCanPlay={() => { if (vref.current?.paused && !needsTap) tryPlay(); }}
        onStalled={() => { if (!needsTap) tryPlay(); }}
        onPlay={() => { setPlaying(true); setNeedsTap(false); fireOnce("play", () => track("VideoPlay", {})); }}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
      />
      {!playing && (
        <span className="vplay" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M7 4.5 20 12 7 19.5Z" /></svg>
        </span>
      )}
      {!playing && (
        <span className="vhint" aria-hidden="true">Toque para ver o vídeo</span>
      )}
      {playing && muted && (
        <span className="cap" aria-hidden="true">👆 Toque para ativar o som</span>
      )}
    </div>
  );
}
