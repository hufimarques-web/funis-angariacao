import type { Metadata } from "next";

// Página interna: nunca indexar nem seguir.
export const metadata: Metadata = {
  title: "Mini-CRM · Qamar",
  robots: { index: false, follow: false, nocache: true },
};

export default function CrmLayout({ children }: { children: React.ReactNode }) {
  return children;
}
