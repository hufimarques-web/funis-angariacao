import { MEMBROS } from "@/lib/membros";
import { Pill } from "./ui";

// Secção de equipa (credibilidade) com dados estruturados schema.org/Person (AEO).
export function Membros() {
  const personsJsonLd = MEMBROS.map((m) => ({
    "@context": "https://schema.org",
    "@type": "Person",
    name: m.nome,
    jobTitle: m.cargo,
    image: `/equipa/${m.foto}`,
    worksFor: { "@type": "RealEstateAgent", name: "Qamar Properties", url: "https://www.qamar.pt" },
    areaServed: "Região de Aveiro, Portugal",
  }));

  return (
    <section className="s col">
      <Pill>Equipa</Pill>
      <h2 className="grad">Quem trata da sua venda</h2>
      <div className="membros">
        {MEMBROS.map((m) => (
          <figure className="membro" key={m.foto}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="mfoto" src={`/equipa/${m.foto}`} alt={m.alt} width={800} height={1000} loading="lazy" />
            <figcaption>
              <b className="mnome">{m.nome}</b>
              <em className="mcargo">{m.cargo}</em>
              <span className="mdesc">{m.descricao}</span>
            </figcaption>
          </figure>
        ))}
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(personsJsonLd) }} />
    </section>
  );
}
