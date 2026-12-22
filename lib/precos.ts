// Faixa de preço de referência por zona, para a calculadora a meio do funil.
//
// Os €/m² abaixo são VALORES INDICATIVOS, com base nos índices de preços à venda
// do Idealista por concelho da Região de Aveiro (≈2026). Servem só para dar uma
// referência à pessoa — não são uma avaliação. O estudo de mercado (com vendas
// reais) é feito depois, antes de assinar seja o que for.
//
// Para atualizar: abre o relatório do Idealista de cada concelho
// (idealista.pt/media/relatorios-preco-habitacao/venda/aveiro/<concelho>/) e
// mete aqui o €/m² mais recente. Só é preciso mexer neste ficheiro.

import { type Answers, digits, isTerreno } from "./form";

export const PRECO_FONTE = "índices de preços à venda do Idealista";
export const PRECO_PERIODO = "2026";

// €/m² à venda, por concelho (indicativo, Idealista ≈2026).
export const PRECO_M2: Record<string, number> = {
  Aveiro: 2900,
  Ílhavo: 2500,
  Ovar: 2230,
  Vagos: 2050,
  Murtosa: 1650,
  Águeda: 1550,
  Estarreja: 1530,
  "Oliveira do Bairro": 1420,
  "Albergaria-a-Velha": 1400,
  Anadia: 1200,
  "Sever do Vouga": 1100,
};

// Ajuste pelo estado da casa (o €/m² base assume pronta a habitar).
const ESTADO_FATOR: Record<string, number> = {
  "Pronta a habitar": 1,
  "Precisa de pequenas obras": 0.9,
  "Precisa de obras profundas": 0.78,
};

// Ajuste pela freguesia/zona que a pessoa escreve (o €/m² base é a média do concelho).
// Dentro do mesmo concelho, o centro e as zonas de praia valem mais, as rurais menos.
// `match` são palavras procuradas no que a pessoa escreve (sem acentos); `nome` é o rótulo.
// Valores indicativos — só ajustam a média do concelho para cima ou para baixo.
type Zona = { concelho: string; match: string[]; nome: string; fator: number };
const ZONAS: Zona[] = [
  // Aveiro
  { concelho: "Aveiro", match: ["gloria", "vera cruz", "centro"], nome: "Glória / Vera Cruz", fator: 1.15 },
  { concelho: "Aveiro", match: ["esgueira"], nome: "Esgueira", fator: 1.02 },
  { concelho: "Aveiro", match: ["aradas"], nome: "Aradas", fator: 1.0 },
  { concelho: "Aveiro", match: ["santa joana"], nome: "Santa Joana", fator: 0.95 },
  { concelho: "Aveiro", match: ["sao bernardo", "s bernardo"], nome: "São Bernardo", fator: 0.95 },
  { concelho: "Aveiro", match: ["oliveirinha"], nome: "Oliveirinha", fator: 0.86 },
  { concelho: "Aveiro", match: ["cacia"], nome: "Cacia", fator: 0.82 },
  { concelho: "Aveiro", match: ["eixo", "eirol", "nariz", "requeixo", "fatima", "nossa senhora"], nome: "zona rural de Aveiro", fator: 0.8 },
  // Ílhavo
  { concelho: "Ílhavo", match: ["costa nova"], nome: "Costa Nova", fator: 1.25 },
  { concelho: "Ílhavo", match: ["barra"], nome: "Barra", fator: 1.2 },
  { concelho: "Ílhavo", match: ["gafanha da nazare"], nome: "Gafanha da Nazaré", fator: 1.0 },
  { concelho: "Ílhavo", match: ["gafanha"], nome: "Gafanha", fator: 0.95 },
  // Ovar
  { concelho: "Ovar", match: ["furadouro"], nome: "Furadouro", fator: 1.15 },
  { concelho: "Ovar", match: ["esmoriz", "cortegaca"], nome: "Esmoriz / Cortegaça", fator: 1.05 },
  // Vagos
  { concelho: "Vagos", match: ["vagueira", "praia"], nome: "Praia da Vagueira", fator: 1.15 },
  // Estarreja
  { concelho: "Estarreja", match: ["pardilho", "veiros", "canelas", "salreu"], nome: "zona rural de Estarreja", fator: 0.9 },
];

// Tira acentos e normaliza, para comparar o que a pessoa escreveu.
const norm = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();

// Procura a zona escrita, mas só dentro do concelho escolhido.
function zonaDe(concelho: string, freguesia: string): Zona | null {
  const t = norm(freguesia);
  if (!t) return null;
  for (const z of ZONAS) {
    if (z.concelho !== concelho) continue;
    if (z.match.some((m) => t.includes(m))) return z;
  }
  return null;
}

export type Faixa = {
  baixo: number; // extremo inferior da faixa
  meio: number; // valor central (referência)
  alto: number; // extremo superior
  m2: number; // €/m² usado (já com os ajustes de zona e estado)
  area: number; // área usada, em m²
  local: string; // rótulo da zona (freguesia se reconhecida, senão o concelho)
};

// Arredonda a mil, para não dar uma falsa precisão.
const milhar = (n: number) => Math.max(0, Math.round(n / 1000) * 1000);

/**
 * Faixa de preço de referência a partir das respostas (concelho + freguesia + área + estado).
 * Usa a freguesia escrita para afinar a média do concelho.
 * Devolve null se não houver dados credíveis (terreno, sem concelho, ou área irrealista).
 */
export function faixaPreco(a: Answers): Faixa | null {
  if (isTerreno(a)) return null;
  const concelho = typeof a.concelho === "string" ? a.concelho : "";
  const base = PRECO_M2[concelho];
  const area = Number(digits(a.area));
  if (!base || !Number.isFinite(area) || area < 15 || area > 2000) return null;

  const estadoFator = ESTADO_FATOR[typeof a.estado === "string" ? a.estado : ""] ?? 0.95;
  const zona = zonaDe(concelho, typeof a.freguesia === "string" ? a.freguesia : "");
  const zonaFator = zona?.fator ?? 1;

  const m2 = Math.round(base * zonaFator * estadoFator);
  const meio = m2 * area;
  return {
    baixo: milhar(meio * 0.9),
    meio: milhar(meio),
    alto: milhar(meio * 1.1),
    m2,
    area,
    local: zona ? zona.nome : concelho,
  };
}
