import { Logo } from "@/components/ui";

// Esqueleto do funil de venda direta. Reutiliza os mesmos componentes do /angariar
// (VSL, quiz, marcação) quando tiver conteúdo próprio — ver lib/content.ts.
export default function Page() {
  return (
    <>
      <header className="col top">
        <div className="logorow"><Logo /></div>
        <div className="hero">
          <h1 className="grad">Funil de venda direta</h1>
          <p className="lead">Em preparação. Este funil vai viver aqui, em <b>clientes.qamar.pt/vender</b>, a partir da mesma base.</p>
        </div>
      </header>
    </>
  );
}
