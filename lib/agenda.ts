// Agenda de avaliações da Qamar.
// AGORA: agenda de exemplo, com horas ocupadas geradas sempre da mesma forma.
// DEPOIS: trocar `ocupado()` pela agenda real da equipa (Google Calendar, Calendly, CRM…).
// Só o servidor (app/api/agenda e app/api/marcacao) usa estas funções.

export type Slot = { h: string; livre: boolean };
export type Dia = { data: string; fechado: boolean; slots: Slot[] };

export const DIAS_A_MOSTRAR = 28;

// Horário das avaliações. Reforçado à tarde e à noite (muitos só podem depois do trabalho).
const SEMANA = ["09:30", "11:00", "14:30", "16:00", "17:30", "18:30", "19:30", "20:30", "21:30"];
const SABADO = ["10:00", "11:30", "15:00", "16:30", "18:00", "19:30"];

// Feriados nacionais (fechado).
const FERIADOS = new Set([
  "2026-12-08", "2026-12-25", "2027-01-01", "2027-03-26", "2027-03-28", "2027-04-25",
  "2027-05-01", "2027-05-27", "2027-06-10", "2027-08-15", "2027-10-05", "2027-11-01",
  "2027-12-01", "2027-12-08", "2027-12-25",
]);

export const isoDia = /^\d{4}-\d{2}-\d{2}$/;

function parse(data: string) {
  const [y, m, d] = data.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}
const key = (d: Date) => d.toISOString().slice(0, 10);

export function horario(data: string): string[] {
  const dow = parse(data).getUTCDay();
  if (dow === 0 || FERIADOS.has(data)) return [];
  return dow === 6 ? SABADO : SEMANA;
}

// Exemplo: cerca de 1 em cada 3 horas está ocupada, sempre as mesmas.
function ocupado(data: string, h: string) {
  let x = 0;
  for (const c of data + h) x = (x * 31 + c.charCodeAt(0)) >>> 0;
  return x % 100 < 34;
}

/** Disponibilidade a partir de `desde` (inclusive), por dias. */
export function disponibilidade(desde: string, dias = DIAS_A_MOSTRAR): Dia[] {
  const out: Dia[] = [];
  const d = parse(desde);
  for (let i = 0; i < dias; i++) {
    const data = key(d);
    const horas = horario(data);
    out.push({ data, fechado: horas.length === 0, slots: horas.map((h) => ({ h, livre: !ocupado(data, h) })) });
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

export function estaLivre(data: string, h: string) {
  return horario(data).includes(h) && !ocupado(data, h);
}
