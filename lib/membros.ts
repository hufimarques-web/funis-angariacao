// Equipa Qamar mostrada nos funis (credibilidade).
// Nome + cargo + foto otimizados para SEO/AEO (ficheiro, alt e schema.org Person).
export type Membro = {
  nome: string;
  cargo: string;
  descricao: string;
  foto: string; // em /public/equipa/
  alt: string;
};

export const MEMBROS: Membro[] = [
  {
    nome: "André Barbosa Queirós",
    cargo: "Finanças e processos",
    descricao: "Contratos, documentação, crédito e escritura.",
    foto: "andre-barbosa-queiros.webp",
    alt: "André Barbosa Queirós, responsável de finanças e processos da Qamar Properties, na Região de Aveiro",
  },
  {
    nome: "Hugo Marques",
    cargo: "Compradores e visitas",
    descricao: "Visitas acompanhadas, propostas e negociação até ao CPCV.",
    foto: "hugo-marques.jpg",
    alt: "Hugo Marques, responsável por compradores e visitas da Qamar Properties, na Região de Aveiro",
  },
];
