import type { Metadata } from "next";
import { FunnelProvider } from "@/components/FunnelProvider";
import WhatsAppButton from "@/components/WhatsAppButton";

// Funil de angariação (venda líquida). Base: clientes.qamar.pt/angariar
export const metadata: Metadata = {
  title: "Venda líquida · Qamar Properties",
  description: "Diga quanto quer receber. Trazemos mais de 3 propostas em 30 dias. Região de Aveiro.",
};

export default function AngariarLayout({ children }: { children: React.ReactNode }) {
  return <FunnelProvider base="/angariar">{children}<WhatsAppButton /></FunnelProvider>;
}
