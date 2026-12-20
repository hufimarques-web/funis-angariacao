"use client";

import { useRef, useState } from "react";
import { UNLOCK_AT, useFunnel } from "./FunnelProvider";

// VSL de produção. Em produção o ficheiro fica no Vercel Blob:
// define NEXT_PUBLIC_VSL_URL com o URL do Blob. Local usa public/vsl.mp4.
// Capa em public/vsl-capa.jpg.
const VIDEO_SRC: string | null = process.env.NEXT_PUBLIC_VSL_URL || "/vsl.mp4";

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

  // Conta só o tempo que corre de facto e regista o ponto máximo visto.
  function onTime(e: React.SyntheticEvent<HTMLVideoElement>) {
    const t = e.currentTarget.currentTime;
    if (last.current != null) {
      const d = t - last.current;
      if (d > 0 && d < 1.5) addWatched(d);
    }
    last.current = t;
    if (t > maxT.current) maxT.current = t;
  }

  // Estilo VSL: não se pode andar para a frente. Saltar à frente volta ao ponto já visto.
  function noSkip(e: React.SyntheticEvent<HTMLVideoElement>) {
    const v = e.currentTarget;
    if (v.currentTime > maxT.current + 0.6) {
      v.currentTime = maxT.current;
    }
  }

  function toggle() {
    const v = vref.current;
    if (!v) return;
    if (v.paused) v.play().catch(() => {});
    else v.pause();
  }

  // Vídeo a correr.
  if (started && VIDEO_SRC) {
    const left = Math.max(0, Math.ceil(UNLOCK_AT - watched));
    return (
      <div className="video vsl" onClick={toggle} role="button" aria-label={playing ? "Pausar o vídeo" : "Reproduzir o vídeo"}>
        <video
          ref={vref}
          src={VIDEO_SRC}
          autoPlay
          playsInline
          poster="/vsl-capa.jpg"
          onTimeUpdate={onTime}
          onSeeking={noSkip}
          onSeeked={noSkip}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
        />
        {!playing && <span className="vplay" aria-hidden="true"><PlayIcon /></span>}
        {!unlocked && <span className="vlockcap">A candidatura abre dentro de {left}s</span>}
      </div>
    );
  }

  // Antes de arrancar: capa + botão de play grande.
  return (
    <button
      className="video poster"
      type="button"
      onClick={() => setStarted(true)}
      aria-label="Ver o vídeo da oferta com som"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="vposter" src="/vsl-capa.jpg" alt="" aria-hidden="true" />
      <span className="vplay" aria-hidden="true"><PlayIcon /></span>
      <span className="cap">Toque para ver com som</span>
    </button>
  );
}
