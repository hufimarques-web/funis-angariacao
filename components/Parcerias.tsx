import { PARCERIAS } from "@/lib/sites";

// Bloco de interligação (backlinks) padrão — presente em todos os funis.
// Links "dofollow" com texto-âncora rico, para SEO e reconhecimento por IA (AEO).
export function Parcerias() {
  return (
    <nav className="parcerias" aria-label="O nosso grupo">
      <span className="parctit">O nosso grupo</span>
      <ul>
        {PARCERIAS.map((s) => (
          <li key={s.url}>
            <a href={s.url} title={s.ancora}>
              <b>{s.nome}</b>
              <em>{s.desc}</em>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
