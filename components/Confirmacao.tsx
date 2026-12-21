"use client";

import { useEffect } from "react";
import { DOCUMENTOS, NA_VISITA, WHATSAPP } from "@/lib/content";
import { useFunnel } from "./FunnelProvider";
import { track } from "@/lib/track";
import { Logo, Pill, StepCards } from "./ui";
import { Parcerias } from "./Parcerias";

// Passo 5 · Avaliação + contrato
export default function Confirmacao() {
  const { lead, booking, ready, base } = useFunnel();
  // Medição (Meta): chegou à confirmação (fim do funil).
  useEffect(() => {
    if (booking) track("Confirmacao", { tipo: booking.kind, funil: base.replace(/^\//, "") });
  }, [booking, base]);
  if (!ready) return <main className="col booked" role="status">A verificar o pedido…</main>;
  if (!booking) return <main className="col booked">
    <h1 className="grad h1s">Sem confirmação nesta sessão.</h1>
    <a className="cta" href={`${base}/marcacao`}>Voltar à agenda</a>
  </main>;
  const call = booking.kind === "chamada";
  const where = lead?.concelho && lead.concelho !== "Outro concelho" ? lead.concelho : "No seu imóvel";

  return (
    <>
      <header className="col top">
        <Logo />
        <div className="okline">
          <i>✓</i>
          <span>{call ? "Pedido de chamada recebido" : "Avaliação marcada"}</span>
        </div>
        <h1 className="grad h1s">{call ? "Ligamos-lhe ainda hoje." : "Até breve, no seu imóvel."}</h1>
        <div className="card glass">
          <small>{call ? "Chamada da equipa" : "Avaliação presencial"}</small>
          <b>{call ? "Ligamos-lhe hoje" : booking.when}</b>
          <p>{call ? "Combinamos a avaliação ao telefone." : `${where} · enviamos a confirmação por WhatsApp`}</p>
        </div>
      </header>

      <main>
        <section className="s col">
          <Pill>Na visita</Pill>
          <h2 className="grad">O que acontece na visita</h2>
          <StepCards items={NA_VISITA} />
        </section>
        <section className="s col">
          <Pill>Documentos</Pill>
          <h2 className="grad">Se tiver à mão</h2>
          <ul className="list glass">
            {DOCUMENTOS.map((d) => (
              <li key={d.name}>
                {d.name}
                <em>{d.tag}</em>
              </li>
            ))}
          </ul>
          <p className="hint">Se faltar algum, tratamos nós no dossier.</p>
          <a className="cta" href={WHATSAPP.href}>Falar por WhatsApp</a>
          <span className="micro">{WHATSAPP.label}</span>
        </section>
      </main>

      <footer className="col foot">
        <Parcerias />
        <p className="footline">Qamar Properties · Região de Aveiro</p>
      </footer>
    </>
  );
}
