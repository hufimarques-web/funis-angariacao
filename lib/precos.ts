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

import { type Answers, digits, isTerreno, AREA_NAO_SEI } from "./form";

export const PRECO_FONTE = "índices de preços à venda do Idealista";
export const PRECO_PERIODO = "nov 2026";

// €/m² à venda, por concelho (índice de preços de venda do Idealista, nov 2026).
export const PRECO_M2: Record<string, number> = {
  Aveiro: 2900,
  Ílhavo: 2500,
  Ovar: 2230,
  Vagos: 2050,
  Murtosa: 1890, // nov 2026 (+22,8 %/ano)
  Águeda: 1700, // nov 2026 (+33,5 %/ano)
  Estarreja: 1530,
  "Oliveira do Bairro": 1570, // nov 2026 (+22,8 %/ano)
  "Albergaria-a-Velha": 1400,
  Anadia: 1250, // nov 2026
  "Sever do Vouga": 1180, // nov 2026
};

// Ajuste pelo estado da casa (o €/m² base assume pronta a habitar).
const ESTADO_FATOR: Record<string, number> = {
  "Pronta a habitar": 1,
  "Precisa de pequenas obras": 0.9,
  "Precisa de obras profundas": 0.78,
};

// Ajuste pela tipologia: casas mais pequenas valem mais por m², as maiores menos
// (a área já entra na conta; isto corrige o €/m² para a dimensão da casa). T2 é a referência.
const TIPOLOGIA_FATOR: Record<string, number> = {
  T0: 1.12,
  T1: 1.07,
  T2: 1,
  T3: 0.96,
  T4: 0.92,
  "T5 ou mais": 0.88,
};

// Ajuste pela freguesia/zona que a pessoa escreve (o €/m² base é a média do concelho).
// Dentro do mesmo concelho, o centro e as zonas de praia valem mais, as rurais menos.
// `match` são palavras procuradas no que a pessoa escreve (sem acentos); `nome` é o rótulo.
// Valores indicativos — só ajustam a média do concelho para cima ou para baixo.
type Zona = { concelho: string; match: string[]; nome: string; fator: number };
// Cobre as freguesias dos 11 concelhos. `match` são palavras procuradas (sem acentos)
// no que a pessoa escreve; a 1.ª que bater, dentro do concelho escolhido, ganha —
// por isso as zonas de praia/centro vêm antes das genéricas. `fator` ajusta a média
// do concelho (praia e centro acima, rural abaixo).
const ZONAS: Zona[] = [
  // ---- Aveiro (base 2900) ----
  { concelho: "Aveiro", match: ["gloria", "vera cruz", "centro"], nome: "Glória / Vera Cruz", fator: 1.15 },
  { concelho: "Aveiro", match: ["esgueira"], nome: "Esgueira", fator: 1.02 },
  { concelho: "Aveiro", match: ["aradas"], nome: "Aradas", fator: 1.0 },
  { concelho: "Aveiro", match: ["sao jacinto", "s jacinto"], nome: "São Jacinto", fator: 1.0 },
  { concelho: "Aveiro", match: ["santa joana"], nome: "Santa Joana", fator: 0.97 },
  { concelho: "Aveiro", match: ["sao bernardo", "s bernardo"], nome: "São Bernardo", fator: 0.95 },
  { concelho: "Aveiro", match: ["oliveirinha"], nome: "Oliveirinha", fator: 0.86 },
  { concelho: "Aveiro", match: ["cacia"], nome: "Cacia", fator: 0.82 },
  { concelho: "Aveiro", match: ["eixo", "eirol"], nome: "Eixo e Eirol", fator: 0.82 },
  { concelho: "Aveiro", match: ["requeixo", "nariz", "fatima"], nome: "Requeixo / Nariz", fator: 0.8 },

  // ---- Ílhavo (base 2500) ----
  { concelho: "Ílhavo", match: ["costa nova"], nome: "Costa Nova", fator: 1.25 },
  { concelho: "Ílhavo", match: ["barra"], nome: "Barra", fator: 1.2 },
  { concelho: "Ílhavo", match: ["gafanha da nazare"], nome: "Gafanha da Nazaré", fator: 1.02 },
  { concelho: "Ílhavo", match: ["gafanha da encarnacao"], nome: "Gafanha da Encarnação", fator: 0.98 },
  { concelho: "Ílhavo", match: ["gafanha do carmo"], nome: "Gafanha do Carmo", fator: 0.92 },
  { concelho: "Ílhavo", match: ["sao salvador", "ilhavo"], nome: "Ílhavo (São Salvador)", fator: 1.0 },
  { concelho: "Ílhavo", match: ["gafanha"], nome: "Gafanha", fator: 0.96 },

  // ---- Águeda (base 1550) ----
  { concelho: "Águeda", match: ["borralha", "agueda"], nome: "Águeda / Borralha", fator: 1.05 },
  { concelho: "Águeda", match: ["aguada de cima"], nome: "Aguada de Cima", fator: 0.9 },
  { concelho: "Águeda", match: ["fermentelos"], nome: "Fermentelos", fator: 0.92 },
  { concelho: "Águeda", match: ["valongo do vouga", "valongo"], nome: "Valongo do Vouga", fator: 0.88 },
  { concelho: "Águeda", match: ["macinhata"], nome: "Macinhata do Vouga", fator: 0.85 },
  { concelho: "Águeda", match: ["trofa", "segadaes", "lamas do vouga"], nome: "Trofa / Segadães", fator: 0.92 },
  { concelho: "Águeda", match: ["travasso", "ois da ribeira"], nome: "Travassô / Óis da Ribeira", fator: 0.88 },
  { concelho: "Águeda", match: ["recardaes", "espinhel"], nome: "Recardães / Espinhel", fator: 0.92 },
  { concelho: "Águeda", match: ["barro", "aguada de baixo"], nome: "Barrô / Aguada de Baixo", fator: 0.9 },
  { concelho: "Águeda", match: ["belazaima", "castanheira do vouga", "agadao"], nome: "Belazaima / Agadão", fator: 0.78 },
  { concelho: "Águeda", match: ["prestimo", "macieira de alcoba"], nome: "Préstimo / Macieira de Alcôba", fator: 0.78 },

  // ---- Albergaria-a-Velha (base 1400) ----
  { concelho: "Albergaria-a-Velha", match: ["valmaior", "albergaria"], nome: "Albergaria-a-Velha / Valmaior", fator: 1.05 },
  { concelho: "Albergaria-a-Velha", match: ["angeja"], nome: "Angeja", fator: 0.95 },
  { concelho: "Albergaria-a-Velha", match: ["branca"], nome: "Branca", fator: 0.95 },
  { concelho: "Albergaria-a-Velha", match: ["alquerubim"], nome: "Alquerubim", fator: 0.9 },
  { concelho: "Albergaria-a-Velha", match: ["sao joao de loure", "frossos", "loure"], nome: "São João de Loure / Frossos", fator: 0.9 },
  { concelho: "Albergaria-a-Velha", match: ["ribeira de fraguas"], nome: "Ribeira de Fráguas", fator: 0.85 },

  // ---- Anadia (base 1200) ----
  { concelho: "Anadia", match: ["arcos", "mogofores"], nome: "Arcos / Mogofores", fator: 1.05 },
  { concelho: "Anadia", match: ["sangalhos"], nome: "Sangalhos", fator: 1.0 },
  { concelho: "Anadia", match: ["vilarinho do bairro"], nome: "Vilarinho do Bairro", fator: 0.95 },
  { concelho: "Anadia", match: ["avelas de caminho"], nome: "Avelãs de Caminho", fator: 0.92 },
  { concelho: "Anadia", match: ["avelas de cima"], nome: "Avelãs de Cima", fator: 0.92 },
  { concelho: "Anadia", match: ["sao lourenco do bairro"], nome: "São Lourenço do Bairro", fator: 0.92 },
  { concelho: "Anadia", match: ["tamengos", "aguim", "ois do bairro"], nome: "Tamengos / Aguim", fator: 0.9 },
  { concelho: "Anadia", match: ["amoreira da gandara", "paredes do bairro", "ancas"], nome: "Amoreira da Gândara / Ancas", fator: 0.9 },
  { concelho: "Anadia", match: ["moita"], nome: "Moita", fator: 0.9 },
  { concelho: "Anadia", match: ["monsarros"], nome: "Vila Nova de Monsarros", fator: 0.85 },

  // ---- Estarreja (base 1530) ----
  { concelho: "Estarreja", match: ["beduido"], nome: "Beduído (Estarreja)", fator: 1.05 },
  { concelho: "Estarreja", match: ["veiros"], nome: "Veiros", fator: 0.95 },
  { concelho: "Estarreja", match: ["avanca"], nome: "Avanca", fator: 0.95 },
  { concelho: "Estarreja", match: ["salreu"], nome: "Salreu", fator: 0.92 },
  { concelho: "Estarreja", match: ["pardilho"], nome: "Pardilhó", fator: 0.9 },
  { concelho: "Estarreja", match: ["canelas", "fermela"], nome: "Canelas / Fermelã", fator: 0.88 },

  // ---- Murtosa (base 1650) ----
  { concelho: "Murtosa", match: ["torreira"], nome: "Torreira", fator: 1.2 },
  { concelho: "Murtosa", match: ["murtosa"], nome: "Murtosa", fator: 1.0 },
  { concelho: "Murtosa", match: ["bunheiro"], nome: "Bunheiro", fator: 0.92 },
  { concelho: "Murtosa", match: ["monte"], nome: "Monte", fator: 0.9 },

  // ---- Oliveira do Bairro (base 1420) ----
  { concelho: "Oliveira do Bairro", match: ["oliveira do bairro"], nome: "Oliveira do Bairro", fator: 1.05 },
  { concelho: "Oliveira do Bairro", match: ["oia"], nome: "Oiã", fator: 1.0 },
  { concelho: "Oliveira do Bairro", match: ["palhaca"], nome: "Palhaça", fator: 0.95 },
  { concelho: "Oliveira do Bairro", match: ["bustos", "troviscal", "mamarrosa"], nome: "Bustos / Troviscal / Mamarrosa", fator: 0.92 },

  // ---- Ovar (base 2230) ----
  { concelho: "Ovar", match: ["furadouro"], nome: "Furadouro", fator: 1.2 },
  { concelho: "Ovar", match: ["esmoriz"], nome: "Esmoriz", fator: 1.07 },
  { concelho: "Ovar", match: ["cortegaca"], nome: "Cortegaça", fator: 1.05 },
  { concelho: "Ovar", match: ["sao joao"], nome: "São João de Ovar", fator: 1.0 },
  { concelho: "Ovar", match: ["arada"], nome: "Arada", fator: 0.98 },
  { concelho: "Ovar", match: ["maceda"], nome: "Maceda", fator: 0.95 },
  { concelho: "Ovar", match: ["sao vicente", "pereira jusa"], nome: "São Vicente de Pereira Jusã", fator: 0.92 },
  { concelho: "Ovar", match: ["valega"], nome: "Válega", fator: 0.9 },
  { concelho: "Ovar", match: ["ovar"], nome: "Ovar", fator: 1.0 },

  // ---- Sever do Vouga (base 1100) ----
  { concelho: "Sever do Vouga", match: ["sever do vouga", "sever"], nome: "Sever do Vouga", fator: 1.05 },
  { concelho: "Sever do Vouga", match: ["rocas do vouga", "rocas"], nome: "Rocas do Vouga", fator: 0.9 },
  { concelho: "Sever do Vouga", match: ["pessegueiro do vouga", "pessegueiro"], nome: "Pessegueiro do Vouga", fator: 0.9 },
  { concelho: "Sever do Vouga", match: ["silva escura"], nome: "Silva Escura", fator: 0.85 },
  { concelho: "Sever do Vouga", match: ["dornelas"], nome: "Dornelas", fator: 0.85 },
  { concelho: "Sever do Vouga", match: ["cedrim", "paradela"], nome: "Cedrim / Paradela", fator: 0.85 },
  { concelho: "Sever do Vouga", match: ["talhadas"], nome: "Talhadas", fator: 0.82 },
  { concelho: "Sever do Vouga", match: ["couto de esteves", "couto"], nome: "Couto de Esteves", fator: 0.82 },

  // ---- Vagos (base 2050) ----
  { concelho: "Vagos", match: ["vagueira", "boa hora", "praia"], nome: "Gafanha da Boa Hora / Vagueira", fator: 1.12 },
  { concelho: "Vagos", match: ["ponte de vagos"], nome: "Ponte de Vagos", fator: 0.96 },
  { concelho: "Vagos", match: ["santo andre"], nome: "Santo André de Vagos", fator: 0.95 },
  { concelho: "Vagos", match: ["calvao"], nome: "Calvão", fator: 0.92 },
  { concelho: "Vagos", match: ["sosa"], nome: "Sosa", fator: 0.92 },
  { concelho: "Vagos", match: ["ouca"], nome: "Ouca", fator: 0.9 },
  { concelho: "Vagos", match: ["santa catarina"], nome: "Santa Catarina", fator: 0.9 },
  { concelho: "Vagos", match: ["fonte de angeao"], nome: "Fonte de Angeão", fator: 0.9 },
  { concelho: "Vagos", match: ["covao do lobo"], nome: "Covão do Lobo", fator: 0.88 },
  { concelho: "Vagos", match: ["vagos", "santo antonio"], nome: "Vagos", fator: 1.0 },
];

// Valor central de m² para cada faixa de área (quem não sabe os m² exatos).
const AREA_FAIXA_M2: Record<string, number> = {
  "Até 60 m²": 50,
  "60 a 90 m²": 75,
  "90 a 120 m²": 105,
  "120 a 160 m²": 140,
  "160 a 200 m²": 180,
  "Mais de 200 m²": 240,
};

// Área típica por tipologia (Região de Aveiro), para estimar quando não há m² nenhuns.
const AREA_TIPICA: Record<string, number> = {
  T0: 42,
  T1: 62,
  T2: 90,
  T3: 120,
  T4: 160,
  "T5 ou mais": 210,
};

// Área MÍNIMA plausível por tipologia. Serve para não aceitar combinações impossíveis
// (ex.: um T4 que uma pessoa marca na faixa "60 a 90 m²") — a tipologia é um sinal mais
// forte da dimensão do que uma faixa que pode ter sido mal escolhida. Quando a área dada
// fica abaixo deste mínimo, usamos o mínimo (senão a conta €/m² × área dava valores absurdos
// para baixo). Não mexe em áreas realistas nem em casas grandes (esse lado respeita-se).
const AREA_MINIMA: Record<string, number> = {
  T0: 28,
  T1: 42,
  T2: 58,
  T3: 88,
  T4: 130,
  "T5 ou mais": 165,
};

// Converte a resposta da área num nº de m² para a conta.
// `exato` diz se a pessoa deu os m² (vs. uma faixa ou estimativa por tipologia).
export function areaM2(a: Answers): { m2: number; exato: boolean } | null {
  const tip = typeof a.tipologia === "string" ? a.tipologia : "";
  const minima = AREA_MINIMA[tip];
  // Garante que a área nunca fica abaixo do mínimo plausível para a tipologia.
  // Quando o mínimo tem de entrar, a área deixa de ser "exata" (é um ajuste), para
  // a faixa alargar e não dar uma falsa precisão.
  const coerente = (r: { m2: number; exato: boolean }) =>
    minima && r.m2 < minima ? { m2: minima, exato: false } : r;

  const s = String(a.area ?? "").trim();
  if (s && s !== AREA_NAO_SEI && AREA_FAIXA_M2[s]) return coerente({ m2: AREA_FAIXA_M2[s], exato: false });
  if (s && s !== AREA_NAO_SEI) {
    const n = Number(digits(s));
    if (Number.isFinite(n) && n >= 15 && n <= 2000) return coerente({ m2: n, exato: true });
  }
  // Não sabe os m² (ou valor irrealista): estima pela tipologia da casa.
  const t = AREA_TIPICA[tip];
  return t ? { m2: t, exato: false } : null;
}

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
  estimado: boolean; // true se a área foi uma faixa/estimativa (não os m² exatos)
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
  const area = areaM2(a);
  if (!base || !area) return null;

  const estadoFator = ESTADO_FATOR[typeof a.estado === "string" ? a.estado : ""] ?? 0.95;
  const tipoFator = TIPOLOGIA_FATOR[typeof a.tipologia === "string" ? a.tipologia : ""] ?? 1;
  const zona = zonaDe(concelho, typeof a.freguesia === "string" ? a.freguesia : "");
  const zonaFator = zona?.fator ?? 1;

  const m2 = Math.round(base * zonaFator * estadoFator * tipoFator);
  // Quando a área é estimada, alarga a faixa (±15 %) para não dar falsa precisão.
  const margem = area.exato ? 0.1 : 0.15;
  const meio = m2 * area.m2;
  return {
    baixo: milhar(meio * (1 - margem)),
    meio: milhar(meio),
    alto: milhar(meio * (1 + margem)),
    m2,
    area: area.m2,
    estimado: !area.exato,
    local: zona ? zona.nome : concelho,
  };
}
