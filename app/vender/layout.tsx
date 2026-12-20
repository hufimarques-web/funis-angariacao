import type { Metadata } from "next";
import { FunnelProvider } from "@/components/FunnelProvider";

// Funil de venda direta (a construir). Base: clientes.qamar.pt/vender
export const metadata: Metadata = {
  title: "Comprar com a Qamar · Qamar Properties",
  description: "Funil de venda direta — em preparação.",
};

export default function VenderLayout({ children }: { children: React.ReactNode }) {
  return <FunnelProvider base="/vender">{children}</FunnelProvider>;
}
