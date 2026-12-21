// Textos e dados do funil. Mude aqui sem mexer nos componentes.

export const WHATSAPP = { label: "+351 967 708 397", href: "https://wa.me/351967708397" };

export const FACTS = [
  { big: "+3", small: "propostas em 30 dias" },
  { big: "0 €", small: "de comissão a somar ao seu valor" },
];

export type IconName = "chart" | "doc" | "ruler" | "camera" | "folder" | "eye";

export const INCLUIDO: { icon: IconName; title: string; text: string }[] = [
  { icon: "chart", title: "Estudo de mercado", text: "Quanto vale a sua casa, com vendas reais" },
  { icon: "doc", title: "Relatório do imóvel", text: "O estado da sua casa, por escrito" },
  { icon: "ruler", title: "Orçamentos de obra", text: "O comprador sabe o que custa cada obra" },
  { icon: "camera", title: "Fotos, renders e plantas", text: "A sua casa no seu melhor" },
  { icon: "folder", title: "Dossier completo", text: "Pronto para o banco do comprador" },
  { icon: "eye", title: "Relatório de visitas", text: "Sabe o que cada comprador disse" },
];

export const COMO_COMECA = [
  { title: "Candidate a sua casa", text: "Algumas perguntas sobre o imóvel e a venda. 3 minutos." },
  { title: "Avaliamos consigo, no imóvel", text: "Marca já, ou ligamos-lhe no próprio dia." },
  { title: "Decide o seu valor, por escrito", text: "Se concordar, assina ali. Se não, não assina." },
];

// tbc: resposta ainda por confirmar pela equipa
export const FAQ = [
  { q: "Como funciona a venda com valor líquido?", a: "Diz-nos quanto quer receber depois de ver o estudo de mercado. Na escritura recebe esse valor. O que vendermos acima dele é a nossa remuneração." },
  { q: "Tenho de pagar fotografias ou relatórios?", a: "Não. Fotografias, renders, plantas, relatório da casa e orçamentos de obra ficam por nossa conta, e o material fica consigo." },
  { q: "E se não houver 3 propostas em 30 dias?", a: "As 3 propostas em 30 dias são o nosso objetivo e é para isso que preparamos a casa e a divulgação. Se o mercado responder abaixo disso, revemos consigo o preço e a estratégia, sem custos adicionais." },
  { q: "Quando é paga a vossa remuneração?", a: "Só na escritura, e apenas sobre o valor acima do que pediu. Se não vender, não paga nada." },
  { q: "Posso continuar a vender por conta própria?", a: "As condições ficam definidas no contrato, de forma clara e por escrito. Explicamos tudo na visita, antes de assinar seja o que for." },
];

export const NA_VISITA = [
  { title: "Vemos a casa consigo", text: "Divisão a divisão, com o relatório do estado da casa em mente." },
  { title: "Mostramos o estudo de mercado", text: "Vendas reais da zona, para decidir o seu valor com números à frente." },
  { title: "Valor líquido e contrato por escrito", text: "Se concordar, assina no imóvel. Se não, não assina." },
];

export const DOCUMENTOS = [
  { name: "Caderneta predial", tag: "Ajuda" },
  { name: "Certidão permanente", tag: "Ajuda" },
  { name: "Certificado energético", tag: "Se tiver" },
  { name: "Plantas da casa", tag: "Se tiver" },
];

// Estimativa da comissão habitual: 5 % + IVA a 23 %
export const COMISSAO = 0.05 * 1.23;

export const eur = (n: number) =>
  Math.round(n).toLocaleString("pt-PT").replace(/[.  ]/g, " ") + " €";
