"use client";

import { useRef, useState } from "react";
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
  const { addWatched, watched, unlocked } = useFunnel();
  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const vref = useRef<HTMLVideoElement>(null);
  const last = useRef<number | null>(null);
  const maxT = useRef(0); // ponto mais à frente já visto (não deixa saltar para além disto)
  const fired = useRef<Set<string>>(new Set()); // marcos de medição já enviados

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

  // Um único <video> sempre montado: o primeiro toque dá play com som, sem trocar
  // de elemento (arranque suave, sem flash). A capa fica no atributo poster.
  function toggle() {
    const v = vref.current;
    if (!v) return;
    if (!started) setStarted(true);
    if (v.paused) {
      v.muted = false;
      v.play().catch(() => {});
    } else {
      v.pause();
    }
  }

  const left = Math.max(0, Math.ceil(UNLOCK_AT - watched));

  return (
    <div
      className="video vsl"
      onClick={toggle}
      role="button"
      tabIndex={0}
      aria-label={playing ? "Pausar o vídeo" : "Ver o vídeo da oferta com som"}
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
        preload="metadata"
        poster="/vsl-capa.jpg"
        onTimeUpdate={onTime}
        onSeeking={noSkip}
        onSeeked={noSkip}
        onPlay={() => { setPlaying(true); fireOnce("play", () => track("VideoPlay", {})); }}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
      />
      {!playing && <span className="vplay" aria-hidden="true"><PlayIcon /></span>}
      {!started && <span className="cap">Toque para ver com som</span>}
      {started && !unlocked && <span className="vlockcap">A candidatura abre dentro de {left}s</span>}
    </div>
  );
}
