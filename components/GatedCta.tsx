"use client";

import Link from "next/link";
import { UNLOCK_AT, useFunnel } from "./FunnelProvider";
import { Arrow } from "./ui";

// "Candidatar o meu imóvel" só abre depois de 30 s de vídeo vistos.
export default function GatedCta({ label = "Candidatar o meu imóvel" }: { label?: string }) {
  const { watched, unlocked, base } = useFunnel();

  if (unlocked) {
    return (
      <>
        <Link href={`${base}/candidatura`} scroll={false} className="cta">
          {label} <Arrow />
        </Link>
        <span className="micro">Candidatura em 3 minutos</span>
      </>
    );
  }

  const left = Math.ceil(UNLOCK_AT - watched);
  const pct = (watched / UNLOCK_AT) * 100;

  return (
    <>
      <button
        type="button"
        className="cta locked"
        aria-disabled="true"
        onClick={() => document.querySelector(".video")?.scrollIntoView({ behavior: "smooth", block: "center" })}
      >
        <span className="fill" style={{ width: `${pct}%` }} aria-hidden="true" />
        <svg className="lock" width="16" height="18" viewBox="0 0 16 18" aria-hidden="true">
          <rect x="1.5" y="8" width="13" height="9" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="M4.5 8V5.5a3.5 3.5 0 0 1 7 0V8" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </svg>
        {label}
      </button>
      <span className="micro" aria-live="polite">
        {watched > 0 ? `Disponível dentro de ${left} s de vídeo` : "Disponível depois de ver 30 s do vídeo"}
      </span>
    </>
  );
}
