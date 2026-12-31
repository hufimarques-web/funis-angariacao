import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Cormorant_Garamond, Inter, Inter_Tight } from "next/font/google";
import { Motion } from "@/components/Motion";
import "./globals.css";

// Meta Pixel — medição de resultados (PageView + evento Lead na candidatura).
const FB_PIXEL_ID = "1970345654337502";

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
        {/* Browsers in-app (Instagram/Facebook/Messenger) em iOS antigo às vezes não
            correm animações com delay e deixavam botões presos invisíveis/sem toque.
            Marcamos <html class="inapp"> antes do paint para desligar as animações de
            entrada (ver globals.css). Corre cedo e sem bloquear. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              'try{var u=navigator.userAgent||"";if(/Instagram|FBAN|FBAV|FB_IAB|FBIOS|Messenger|Line\\//i.test(u)){document.documentElement.classList.add("inapp");}}catch(e){}',
          }}
        />
        <Script id="fb-pixel" strategy="afterInteractive">{`
          !function(f,b,e,v,n,t,s)
          {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
          n.callMethod.apply(n,arguments):n.queue.push(arguments)};
          if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
          n.queue=[];t=b.createElement(e);t.async=!0;
          t.src=v;s=b.getElementsByTagName(e)[0];
          s.parentNode.insertBefore(t,s)}(window, document,'script',
          'https://connect.facebook.net/en_US/fbevents.js');
          fbq('init', '${FB_PIXEL_ID}');
          fbq('track', 'PageView');
        `}</Script>
        <noscript>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img height="1" width="1" style={{ display: "none" }} alt=""
            src={`https://www.facebook.com/tr?id=${FB_PIXEL_ID}&ev=PageView&noscript=1`} />
        </noscript>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(orgJsonLd) }} />
        <Motion />
        {children}
      </body>
    </html>
  );
}
