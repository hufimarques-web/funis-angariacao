"use client";

import { useEffect, useRef, useState } from "react";
import { UNLOCK_AT, useFunnel } from "./FunnelProvider";
import { track } from "@/lib/track";

// VSL de produção. Em produção o ficheiro fica no Vercel Blob:
// define NEXT_PUBLIC_VSL_URL com o URL do Blob. Local usa public/vsl.mp4.
// Capa em public/vsl-capa.jpg.
const VIDEO_SRC: string = process.env.NEXT_PUBLIC_VSL_URL || "/vsl.mp4";

// Ícone de play (triângulo cheio).
function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 4.5 20 12 7 19.5Z" />
    </svg>
  );
}

export default function Video() {
  const { addWatched } = useFunnel();
  const [muted, setMuted] = useState(true);
  const [playing, setPlaying] = useState(false);
  const vref = useRef<HTMLVideoElement>(null);
  const last = useRef<number | null>(null);
  const maxT = useRef(0); // ponto mais à frente já visto (não deixa saltar para além disto)
  const fired = useRef<Set<string>>(new Set()); // marcos de medição já enviados

  // Arranca sozinho em mudo (autoplay com som é bloqueado pelos browsers) e ativa o som
  // no primeiro gesto da pessoa em qualquer parte da página — sem ter de tocar no vídeo.
  useEffect(() => {
    const v = vref.current;
    if (!v) return;
    v.muted = true;
    v.play().catch(() => {});

    const events = ["pointerdown", "touchstart", "keydown", "scroll"];
    const remove = () => events.forEach((e) => window.removeEventListener(e, unmute));
    function unmute() {
      const el = vref.current;
      if (!el) return;
      el.muted = false;
      setMuted(false);
      el.play().catch(() => {});
      remove();
    }
    events.forEach((e) => window.addEventListener(e, unmute, { passive: true }));
    return remove;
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

  // O vídeo já corre em mudo: o primeiro toque ativa o som. Depois, alterna play/pausa.
  function toggle() {
    const v = vref.current;
    if (!v) return;
    if (muted) {
      v.muted = false;
      setMuted(false);
      if (v.paused) v.play().catch(() => {});
      return;
    }
    if (v.paused) v.play().catch(() => {});
    else v.pause();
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
        onPlay={() => { setPlaying(true); fireOnce("play", () => track("VideoPlay", {})); }}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
      />
      {!playing && <span className="vplay" aria-hidden="true"><PlayIcon /></span>}
    </div>
  );
}
