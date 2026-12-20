"use client";

import Link from "next/link";
import type { IconName } from "@/lib/content";
import { useFunnel } from "./FunnelProvider";

export function Logo() {
  const { base } = useFunnel();
  return (
    <Link href={base} className="logo" aria-label="Qamar Properties">
      <b>QAMAR</b>
      <i />
      <small>PROPERTIES</small>
    </Link>
  );
}

export function Arrow() {
  return (
    <svg className="arr" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const PATHS: Record<IconName, string> = {
  chart: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  doc: "M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6",
  ruler: "M3 17 17 3l4 4L7 21zM7 13l2 2M10 10l2 2M13 7l2 2",
  camera: "M4 8h3l2-3h6l2 3h3v11H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8",
  folder: "M3 6h6l2 2h10v11H3zM3 10h18",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6",
};

export function Icon({ name }: { name: IconName }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Pill({ children }: { children: React.ReactNode }) {
  return <span className="pill">{children}</span>;
}

export function StepCards({ items }: { items: { title: string; text: string }[] }) {
  return (
    <div className="cards">
      {items.map((s, i) => (
        <div className="scard glass" key={s.title}>
          <span className="num">{String(i + 1).padStart(2, "0")}</span>
          <b>{s.title}</b>
          <span>{s.text}</span>
        </div>
      ))}
    </div>
  );
}

export function CtaLink({ children = "Candidatar o meu imóvel" }: { children?: React.ReactNode }) {
  const { base } = useFunnel();
  return (
    <Link href={`${base}/candidatura`} scroll={false} className="cta">
      {children} <Arrow />
    </Link>
  );
}
