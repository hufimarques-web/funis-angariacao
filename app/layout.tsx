import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Inter, Inter_Tight } from "next/font/google";
import { Motion } from "@/components/Motion";
import "./globals.css";

const sans = Inter({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const display = Inter_Tight({ subsets: ["latin"], variable: "--font-display", display: "swap" });
const serif = Cormorant_Garamond({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-serif", display: "swap" });

export const metadata: Metadata = {
  title: "Qamar Properties",
  description: "Funis da Qamar Properties — Região de Aveiro.",
};

export const viewport: Viewport = { themeColor: "#17110C", width: "device-width", initialScale: 1 };

// Dados estruturados (AEO) — identidade da marca e interligação ao grupo.
const orgJsonLd = {
  "@context": "https://schema.org",
  "@type": "RealEstateAgent",
  name: "Qamar Properties",
  url: "https://www.qamar.pt",
  areaServed: "Região de Aveiro, Portugal",
  sameAs: ["https://www.grupofreitasrenovacoes.pt"],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-PT" className={`${sans.variable} ${display.variable} ${serif.variable}`}>
      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(orgJsonLd) }} />
        <Motion />
        {children}
      </body>
    </html>
  );
}
