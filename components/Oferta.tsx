import { COMO_COMECA, FACTS, FAQ, INCLUIDO, WHATSAPP } from "@/lib/content";
import { Icon, Pill, StepCards } from "./ui";
import Video from "./Video";
import Calculadora from "./Calculadora";
import GatedCta from "./GatedCta";
import { Parcerias } from "./Parcerias";
import { Membros } from "./Membros";

// Passo 2 · VSL com a oferta, para o proprietário que quer vender
export default function Oferta() {
  return (
    <>
      <header className="col top">
        <div className="hero">
          <h1 className="grad">Mais de 3 propostas pela sua casa em 30 dias.</h1>
          <Video />
          <div className="ctawrap">
            <GatedCta />
          </div>
          <div className="facts">
            {FACTS.map((f) => (
              <div className="glass" key={f.big}>
                <b>{f.big}</b>
                <span>{f.small}</span>
              </div>
            ))}
          </div>
        </div>
      </header>

      <main>
        <Membros />

        <section className="s col">
          <Pill>Incluído</Pill>
          <h2 className="grad">Tudo para vender a sua casa. Por nossa conta.</h2>
          <div className="bento">
            {INCLUIDO.map((t) => (
              <div className="tile glass" key={t.title}>
                <Icon name={t.icon} />
                <b>{t.title}</b>
                <span>{t.text}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="s col">
          <Pill>O seu valor</Pill>
          <h2 className="grad">Recebe o valor que pediu. Nós só ganhamos acima dele.</h2>
          <Calculadora />
        </section>

        <section className="s col">
          <Pill>Como começa</Pill>
          <h2 className="grad">Três passos para pôr a sua casa à venda</h2>
          <StepCards items={COMO_COMECA} />
        </section>

        <section className="s col">
          <Pill>Perguntas</Pill>
          <h2 className="grad">O que os proprietários nos perguntam</h2>
          <div className="faq">
            {FAQ.map((f) => (
              <details className="q glass" key={f.q}>
                <summary>{f.q}</summary>
                <p>
                  {f.a} {f.tbc && <span className="tbc">confirmar</span>}
                </p>
              </details>
            ))}
          </div>
        </section>

        <section className="close col">
          <div className="glass closebox">
            <h2 className="grad">Diga-nos quanto quer receber pela sua casa.</h2>
            <GatedCta />
          </div>
        </section>
      </main>

      <footer className="col foot">
        <Parcerias />
        <p className="footline">Qamar Properties · Região de Aveiro · <a href={WHATSAPP.href}>WhatsApp {WHATSAPP.label}</a></p>
      </footer>
    </>
  );
}
