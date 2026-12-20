// Sites do grupo, para interligação (backlinks) padrão em todos os funis.
// Texto-âncora pensado para SEO/AEO: nome + o que faz + zona.
export const SITES = {
  qamar: {
    nome: "Qamar Properties",
    url: "https://www.qamar.pt",
    ancora: "Qamar Properties — compra e venda de imóveis na Região de Aveiro",
    desc: "Compra e venda de imóveis na Região de Aveiro.",
  },
  freitas: {
    nome: "Freitas Renovações",
    url: "https://www.grupofreitasrenovacoes.pt",
    ancora: "Freitas Renovações — obras e remodelações em Aveiro",
    desc: "Obras e remodelações chave na mão em Aveiro.",
  },
} as const;

// A ordem em que aparecem no bloco de parcerias.
export const PARCERIAS = [SITES.qamar, SITES.freitas];
