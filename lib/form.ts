// Formulário de candidatura, por passos.
// As regras de "não avançamos" vêm do site qamar.pt:
// apartamentos e moradias com licença de habitação, na Região de Aveiro, até 400 000 €.
// Partilhado pelo formulário (cliente) e pela API (servidor), para validarem o mesmo.

export type Answers = Record<string, string | string[]>;

export type Opt = { v: string; stop?: string };

export type Field =
  | { k: string; type: "one"; label?: string; opts: Opt[]; cols?: 1 | 2 | 3 }
  | { k: string; type: "many"; label?: string; opts: Opt[]; none?: string }
  | { k: string; type: "text"; label: string; placeholder?: string; auto?: string; min?: number }
  | { k: string; type: "area"; label: string; placeholder?: string }
  | { k: string; type: "money"; label?: string }
  | { k: string; type: "tel"; label: string }
  | { k: string; type: "email"; label: string }
  | { k: string; type: "check"; label: string };

// Faixas de área, para quem não sabe os m² exatos. Cada uma vale um valor central
// (ver precos.ts) para a calculadora. Quem sabe os m² escreve-os na caixa.
export const AREA_FAIXAS = [
  "Até 60 m²",
  "60 a 90 m²",
  "90 a 120 m²",
  "120 a 160 m²",
  "160 a 200 m²",
  "Mais de 200 m²",
] as const;
export const AREA_NAO_SEI = "Não sei os m²";
export const AREA_OPCOES: readonly string[] = [...AREA_FAIXAS, AREA_NAO_SEI];

export type Step = {
  id: string;
  title: string;
  hint?: string;
  fields: Field[];
  when?: (a: Answers) => boolean;
};

export const VALOR_MIN = 30000;
export const VALOR_MIN_TERRENO = 5000;
// Sem limite máximo: a pessoa pode pedir o valor que quiser, escrevendo-o.
// A barra deslizante vai só até aqui; acima disto, escreve-se à mão.
export const VALOR_BARRA = 500000;

// Mínimo que aceitamos, mais baixo para terrenos (rústicos valem muitas vezes menos).
export const valorMin = (a: Answers) => (isTerreno(a) ? VALOR_MIN_TERRENO : VALOR_MIN);

export const CONCELHOS_FORM = [
  "Aveiro", "Ílhavo", "Águeda", "Albergaria-a-Velha", "Anadia", "Estarreja",
  "Murtosa", "Oliveira do Bairro", "Ovar", "Sever do Vouga", "Vagos",
];

const FORA = "Fora da Região de Aveiro";

// Verdadeiro quando o imóvel escolhido é um terreno (ramo diferente do formulário).
export const isTerreno = (a: Answers) => a.tipo === "Terreno";

export const STEPS: Step[] = [
  {
    id: "tipo",
    title: "Que imóvel quer vender?",
    fields: [{
      k: "tipo", type: "one", opts: [
        { v: "Apartamento" },
        { v: "Moradia" },
        { v: "Terreno" },
        { v: "Loja, escritório ou armazém", stop: "Neste momento trabalhamos apartamentos, moradias e terrenos." },
      ],
    }],
  },

  // ---- Casa (apartamento ou moradia) ----
  {
    id: "tipologia",
    title: "Qual é a tipologia?",
    when: (a) => !isTerreno(a),
    fields: [{ k: "tipologia", type: "one", cols: 3, opts: ["T0", "T1", "T2", "T3", "T4", "T5 ou mais"].map((v) => ({ v })) }],
  },

  // ---- Casa: área ----
  {
    id: "area",
    title: "Qual é a área da casa?",
    hint: "Área bruta aproximada. Se não souber ao certo, escolha uma faixa — ou siga sem os m².",
    when: (a) => !isTerreno(a),
    fields: [{ k: "area", type: "area", label: "Área bruta (m²)", placeholder: "Ex.: 90" }],
  },

  // ---- Terreno ----
  {
    id: "terrenoTipo",
    title: "Que tipo de terreno é?",
    when: isTerreno,
    fields: [{
      k: "terrenoTipo", type: "one", opts: [
        { v: "Urbano (para construção)" },
        { v: "Rústico (agrícola)" },
        { v: "Misto" },
        { v: "Não sei" },
      ],
    }],
  },

  {
    id: "local",
    title: "Onde fica o imóvel?",
    fields: [
      { k: "concelho", type: "one", cols: 2, label: "Concelho", opts: [...CONCELHOS_FORM.map((v) => ({ v })), { v: FORA, stop: "Trabalhamos só na Região de Aveiro." }] },
      { k: "freguesia", type: "text", label: "Freguesia ou rua", placeholder: "Ex.: Glória, Rua de Viseu", auto: "address-level3", min: 3 },
    ],
  },

  // ---- Terreno: área e construção ----
  {
    id: "terrenoArea",
    title: "Como é o terreno?",
    when: isTerreno,
    fields: [
      { k: "terrenoArea", type: "one", cols: 2, label: "Área aproximada", opts: [
        { v: "Até 500 m²" },
        { v: "500 a 1 000 m²" },
        { v: "1 000 a 5 000 m²" },
        { v: "Mais de 5 000 m²" },
      ] },
      { k: "terrenoViab", type: "one", label: "Dá para construir?", opts: [
        { v: "Sim, tem viabilidade de construção" },
        { v: "Ainda não sei" },
        { v: "Não, é rústico sem construção" },
      ] },
    ],
  },

  // ---- Contacto cedo: ficamos logo com o nome e o telemóvel ----
  {
    id: "contacto",
    title: "Como falamos consigo?",
    hint: "Deixe o nome e o telemóvel. É com estes dados que a nossa equipa lhe responde — no próprio dia.",
    fields: [
      { k: "nome", type: "text", label: "Nome completo", auto: "name", min: 5 },
      { k: "tel", type: "tel", label: "Telemóvel" },
    ],
  },

  // ---- Casa: licença de habitação ----
  {
    id: "licenca",
    title: "A casa tem licença de habitação?",
    hint: "Se não souber, verificamos consigo na câmara.",
    when: (a) => !isTerreno(a),
    fields: [{
      k: "licenca", type: "one", opts: [
        { v: "Sim" },
        { v: "Não sei" },
        { v: "Não tem", stop: "Só aceitamos casas com licença de habitação. Quando a situação estiver resolvida, fale connosco." },
      ],
    }],
  },

  // ---- Casa: estado ----
  {
    id: "estado",
    title: "Como está a casa hoje?",
    when: (a) => !isTerreno(a),
    fields: [
      { k: "estado", type: "one", label: "Estado", opts: [
        { v: "Pronta a habitar" },
        { v: "Precisa de pequenas obras" },
        { v: "Precisa de obras profundas" },
      ] },
      { k: "ocupacao", type: "one", label: "Quem vive lá", opts: [
        { v: "Eu ou a minha família" },
        { v: "Está arrendada" },
        { v: "Está vazia" },
      ] },
    ],
  },

  {
    id: "credito",
    title: "Tem algum crédito ou ónus?",
    hint: "Não impede a venda. É tratado na escritura.",
    fields: [{
      k: "credito", type: "one", opts: [
        { v: "Não, está livre" },
        { v: "Tem crédito ou hipoteca" },
        { v: "Tem penhora ou outro ónus" },
        { v: "Não sei" },
      ],
    }],
  },
  {
    id: "motivo",
    title: "Porque quer vender?",
    fields: [{
      k: "motivo", type: "one", opts: [
        { v: "Vou comprar outro imóvel" },
        { v: "Mudança de zona ou de país" },
        { v: "Herança ou partilhas" },
        { v: "Divórcio ou separação" },
        { v: "Preciso de liquidez" },
        { v: "Era um investimento" },
        { v: "Só quero saber quanto vale", stop: "Este pedido é para quem já decidiu vender. Quando decidir, o estudo de mercado faz parte do processo, sem custo." },
      ],
    }],
  },
  {
    id: "prazo",
    title: "Quando quer concretizar a venda?",
    fields: [
      { k: "prazo", type: "one", label: "Prazo", opts: [
        { v: "O mais depressa possível" },
        { v: "Até 3 meses" },
        { v: "3 a 6 meses" },
        { v: "Ainda não decidi", stop: "Este pedido é para quem já decidiu vender. Quando tiver um prazo, estamos cá." },
      ] },
      { k: "avenda", type: "one", label: "O imóvel já está à venda?", opts: [
        { v: "Não" },
        { v: "Sim, por conta própria" },
        { v: "Sim, com uma imobiliária" },
      ] },
    ],
  },
  {
    id: "valor",
    title: "Quanto quer receber?",
    hint: "O valor líquido, na sua mão, na escritura. Confirmamos consigo com o estudo de mercado antes de assinar.",
    fields: [{ k: "valor", type: "money" }],
  },
  {
    id: "liquido",
    title: "Veja a diferença no seu bolso",
    hint: "Para uma venda pelo valor que escolheu.",
    fields: [{
      k: "ajustar", type: "one", label: "Quer mudar o valor que pediu?", opts: [
        { v: "Não, mantenho o valor" },
        { v: "Sim, quero ajustar" },
      ],
    }],
  },
  // ---- Passo final: enviar a candidatura (já temos o contacto) ----
  {
    id: "enviar",
    title: "Tudo pronto",
    fields: [],
  },
];

export const visibleSteps = (a: Answers) => STEPS.filter((s) => !s.when || s.when(a));

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
export const digits = (v: unknown) => str(v).replace(/\D/g, "");

/** Motivo para parar, se a resposta escolhida for uma das que não aceitamos. */
export function stopReason(f: Field, a: Answers): string | null {
  if (f.type === "one") return f.opts.find((o) => o.v === a[f.k])?.stop ?? null;
  return null;
}

/** O campo está bem preenchido? (sem contar com as respostas que param o pedido) */
export function fieldOk(f: Field, a: Answers): boolean {
  const v = a[f.k];
  switch (f.type) {
    case "one": return f.opts.some((o) => o.v === v);
    case "many": return Array.isArray(v) && v.length > 0 && v.every((x) => f.opts.some((o) => o.v === x));
    case "text": { const s = str(v); return s.length >= (f.min ?? 2) && s.length < 160; }
    case "area": {
      const s = str(v);
      if (AREA_OPCOES.includes(s)) return true; // escolheu uma faixa ou "não sei"
      const n = Number(digits(s));
      return Number.isFinite(n) && n >= 15 && n <= 2000; // escreveu os m²
    }
    case "money": { const n = Number(digits(v)); return n >= valorMin(a); }
    case "tel": return /^[29]\d{8}$/.test(digits(v));
    case "email": return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(str(v)) && str(v).length < 160;
    case "check": return v === "sim";
  }
}

export const fieldMsg: Record<Field["type"], string> = {
  one: "Escolha uma opção.",
  many: "Escolha pelo menos uma opção.",
  text: "Preencha este campo.",
  area: "Escreva os m² ou escolha uma opção abaixo.",
  money: "Indique o valor que quer receber.",
  tel: "Número português com 9 dígitos.",
  email: "Escreva um e-mail válido.",
  check: "Precisamos desta confirmação.",
};

/** Validação completa (todos os campos preenchidos). */
export function validateAll(a: Answers): boolean {
  return visibleSteps(a).every((s) => s.fields.every((f) => fieldOk(f, a) && !stopReason(f, a)));
}

/**
 * Validação do servidor: exige as respostas do funil e um telemóvel válido.
 * O nome e a melhor hora são opcionais, para que as leads do WhatsApp
 * (que só deixam o telemóvel) entrem na mesma no CRM.
 */
export function validateLead(a: Answers): boolean {
  if (!/^[29]\d{8}$/.test(digits(a.tel))) return false;
  return visibleSteps(a).every((s) =>
    s.fields.every((f) => {
      if (f.k === "nome" || f.k === "hora") return true; // opcionais no servidor
      return fieldOk(f, a) && !stopReason(f, a);
    }),
  );
}

// Valor de uma resposta em texto legível (puro, seguro no cliente e no servidor).
function shownValue(f: Field, v: Answers[string]): string {
  if (Array.isArray(v)) return v.join(", ");
  if (v == null || v === "") return "";
  if (f.type === "check") return v === "sim" ? "Sim" : "Não";
  if (f.type === "money") { const n = Number(digits(v)); return n ? `${n.toLocaleString("pt-PT").replace(/\./g, " ")} €` : ""; }
  if (f.type === "tel") { const d = digits(v); return d ? `+351 ${d}` : ""; }
  return String(v);
}

/**
 * Lista de pergunta → resposta já respondidas, pela ordem do formulário.
 * Usada para registar as respostas inacabadas de quem não termina a candidatura.
 */
export function respostasList(a: Answers): { pergunta: string; resposta: string }[] {
  return visibleSteps(a).flatMap((s) =>
    s.fields
      .map((f) => ({ pergunta: ("label" in f && f.label) || s.title, resposta: shownValue(f, a[f.k]) }))
      .filter((r) => r.resposta),
  );
}
