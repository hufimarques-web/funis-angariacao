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

export type Faixa = {
  baixo: number; // extremo inferior da faixa
  meio: number; // valor central (referência)
  alto: number; // extremo superior
  m2: number; // €/m² usado (já com o ajuste do estado)
  area: number; // área usada, em m²
  concelho: string;
};

// Arredonda a mil, para não dar uma falsa precisão.
const milhar = (n: number) => Math.max(0, Math.round(n / 1000) * 1000);

/**
 * Faixa de preço de referência a partir das respostas (concelho + área + estado).
 * Devolve null se não houver dados credíveis (terreno, sem concelho, ou área irrealista).
 */
export function faixaPreco(a: Answers): Faixa | null {
  if (isTerreno(a)) return null;
  const concelho = typeof a.concelho === "string" ? a.concelho : "";
  const base = PRECO_M2[concelho];
  const area = Number(digits(a.area));
  if (!base || !Number.isFinite(area) || area < 15 || area > 2000) return null;

  const fator = ESTADO_FATOR[typeof a.estado === "string" ? a.estado : ""] ?? 0.95;
  const m2 = Math.round(base * fator);
  const meio = m2 * area;
  return {
    baixo: milhar(meio * 0.9),
    meio: milhar(meio),
    alto: milhar(meio * 1.1),
    m2,
    area,
    concelho,
  };
}
