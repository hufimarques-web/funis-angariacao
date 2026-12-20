import { redirect } from "next/navigation";

// Raiz da base (clientes.qamar.pt). Cada funil tem o seu caminho próprio;
// a raiz encaminha para o funil principal.
export default function Page() {
  redirect("/angariar");
}
