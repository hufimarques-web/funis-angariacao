"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Dia } from "@/lib/agenda";
import { useFunnel } from "./FunnelProvider";
import { track, trackStd } from "@/lib/track";
import { Arrow, Logo } from "./ui";

const SEM = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

const toKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const fromKey = (k: string) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d, 12); };
const longDate = (k: string) => { const d = fromKey(k); return `${DIAS[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]}`; };
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// Passo 4 · Marcação da avaliação, com a agenda da equipa.
export default function Marcacao() {
  const router = useRouter();
  const { lead, setBooking, base, reference, ready, booking } = useFunnel();

  const [dias, setDias] = useState<Dia[] | null>(null);
  const [erro, setErro] = useState(false);
  const [falha, setFalha] = useState("");
  const [mes, setMes] = useState(0); // 0 = primeiro mês com datas, 1 = o seguinte
  const [dir, setDir] = useState<"f" | "b">("f");
  const [dia, setDia] = useState<string | null>(null);
  const [hora, setHora] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "sending" | "calling" | "done" | "taken">("idle");

  const busy = state === "sending" || state === "calling";
  const hoje = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Lisbon", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  useEffect(() => {
    const amanha = fromKey(hoje);
    amanha.setDate(amanha.getDate() + 1);
    fetch(`/api/agenda?desde=${toKey(amanha)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((j) => { if (j.exemplo || !Array.isArray(j.dias)) throw new Error(); setDias(j.dias); })
      .catch(() => setErro(true));
  }, [hoje]);

  // Medição (Meta): chegou à marcação.
  const abriuMarc = useRef(false);
  useEffect(() => {
    if (!abriuMarc.current) { abriuMarc.current = true; track("AbriuMarcacao", { funil: base.replace(/^\//, "") }); }
  }, [base]);

  const porData = useMemo(() => new Map((dias ?? []).map((d) => [d.data, d])), [dias]);
  const livres = (d?: Dia) => d?.slots.filter((s) => s.livre).length ?? 0;
  const proxima = useMemo(() => {
    for (const d of dias ?? []) { const s = d.slots.find((x) => x.livre); if (s) return { data: d.data, h: s.h }; }
    return null;
  }, [dias]);

  // Meses que a agenda cobre.
  const meses = useMemo(() => {
    if (!dias?.length) return [];
    const a = fromKey(dias[0].data), b = fromKey(dias[dias.length - 1].data);
    const out = [{ y: a.getFullYear(), m: a.getMonth() }];
    if (a.getMonth() !== b.getMonth() || a.getFullYear() !== b.getFullYear()) out.push({ y: b.getFullYear(), m: b.getMonth() });
    return out;
  }, [dias]);
  const cur = meses[Math.min(mes, meses.length - 1)];

  // Grelha do mês, a começar à segunda-feira.
  const grelha = useMemo(() => {
    if (!cur) return [];
    const first = new Date(cur.y, cur.m, 1, 12);
    const lead = (first.getDay() + 6) % 7;
    const n = new Date(cur.y, cur.m + 1, 0).getDate();
    const cells: (string | null)[] = Array(lead).fill(null);
    for (let d = 1; d <= n; d++) cells.push(toKey(new Date(cur.y, cur.m, d, 12)));
    while (cells.length % 7) cells.push(null);
    return cells;
  }, [cur]);

  // Depois de escolher, leva a pessoa ao passo seguinte (no telemóvel fica fora do ecrã).
  useEffect(() => {
    if (!dia) return;
    const t = window.setTimeout(() => {
      const el = document.querySelector(hora ? ".sum" : ".hours");
      const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      el?.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "nearest" });
    }, 120);
    return () => window.clearTimeout(t);
  }, [dia, hora]);


  const escolhido = dia ? porData.get(dia) : undefined;

  function irMes(n: number) {
    setDir(n > mes ? "f" : "b");
    setMes(n);
  }

  function escolherDia(k: string) {
    setDia(k);
    setHora(null);
    if (state === "taken") setState("idle");
  }

  function maisCedo() {
    if (!proxima) return;
    const d = fromKey(proxima.data);
    const i = meses.findIndex((x) => x.y === d.getFullYear() && x.m === d.getMonth());
    if (i >= 0 && i !== mes) irMes(i);
    setDia(proxima.data);
    setHora(proxima.h);
  }

  async function confirmar() {
    if (!dia || !hora || !reference || busy) return;
    setFalha("");
    setState("sending");
    try {
      const r = await fetch("/api/marcacao", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: dia, hora, ref: reference }),
      });
      const result = await r.json();
      if (result.error === "marcada") {
        setFalha("Já tem uma avaliação marcada. Para alterar a data, fale connosco.");
        setState("idle");
        return;
      }
      if (r.status === 409) {
        setState("taken");
        setDias(current => current?.map(d => d.data !== dia ? d : {
          ...d, slots: d.slots.map(s => s.h === hora ? { ...s, livre: false } : s)
        }) ?? null);
        setHora(null);
        return;
      }
      if (!r.ok || result.ok !== true) throw new Error();
      const d = fromKey(dia);
      setBooking({ kind: "visita", when: `${cap(DIAS[d.getDay()])}, ${d.getDate()}/${d.getMonth() + 1} · ${hora}` });
      trackStd("Schedule", { tipo: "visita", funil: base.replace(/^\//, "") });
      setState("done");
      window.setTimeout(() => router.push(`${base}/confirmacao`), 1400);
    } catch {
      setState("idle");
      setFalha("Não foi possível marcar. Tente outra vez ou peça que lhe liguemos.");
    }
  }

  async function ligar() {
    if (!reference || busy) return;
    setState("calling");
    setFalha("");
    try {
      const r = await fetch("/api/marcacao", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "chamada", ref: reference }),
      });
      const result = await r.json();
      if (result.error === "marcada") {
        setFalha("Já tem uma avaliação marcada. Para alterar a data, fale connosco.");
        setState("idle");
        return;
      }
      if (!r.ok || result.ok !== true) throw new Error();
      setBooking({ kind: "chamada" });
      track("PediuChamada", { funil: base.replace(/^\//, "") });
      router.push(`${base}/confirmacao`);
    } catch {
      setState("idle");
      setFalha("Não foi possível registar o pedido de chamada. Tente de novo.");
    }
  }

  const first = lead?.nome?.split(" ")[0];
  const local = [lead?.freguesia, lead?.concelho].filter((x) => typeof x === "string" && x).join(", ");
  const casa = [lead?.tipo, lead?.tipo === "Terreno" ? lead?.terrenoTipo : lead?.tipologia].filter((x) => typeof x === "string" && x).join(" ");

  if (!ready) return <main className="col booked" role="status">A preparar a agenda…</main>;
  if (booking && state !== "done") return <main className="col booked">
    <h1 className="grad h1s">{booking.kind === "visita" ? "Avaliação marcada." : "Pedido de chamada recebido."}</h1>
    <a className="cta" href={`${base}/confirmacao`}>Ver confirmação</a>
  </main>;

  if (state === "done") {
    return (
      <main className="col booked" role="status">
        <svg className="draw" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29" /><path d="M19 33l9 9 17-19" /></svg>
        <h1 className="grad h1s">Avaliação marcada.</h1>
        <p className="lead">{dia && cap(longDate(dia))} · {hora}</p>
      </main>
    );
  }

  return (
    <>
      <header className="col top">
        <Logo />
        {reference && <div className="okline">
          <i>✓</i>
          <span>{first ? `Obrigado, ${first}. ` : ""}Candidatura recebida.</span>
        </div>}
        <h1 className="grad h1s">{reference ? "Escolha quando vemos o seu imóvel." : "Horários de avaliação"}</h1>
        {!reference && <a className="cta" href={base}>Candidatar o meu imóvel para marcar</a>}
        <p className="lead">Estas são as horas livres da nossa equipa. A avaliação é no imóvel e demora cerca de uma hora.</p>
      </header>

      <main className="col bk">
        {reference && proxima && !dia && (
          <button type="button" className="soon" onClick={maisCedo}>
            <span className="pulse" aria-hidden="true" />
            <span>
              <small>Mais cedo possível</small>
              <b>{cap(longDate(proxima.data))} · {proxima.h}</b>
            </span>
            <Arrow />
          </button>
        )}

        <section className="glass cal" aria-label="Calendário">
          <div className="calhead">
            <button type="button" className="calnav" onClick={() => irMes(mes - 1)} disabled={mes === 0 || !dias} aria-label="Mês anterior"><Arrow /></button>
            <h2 key={cur ? `${cur.y}-${cur.m}` : "x"} className={`calmonth ${dir}`}>
              {cur ? `${cap(MESES[cur.m])} ${cur.y}` : "A carregar agenda…"}
            </h2>
            <button type="button" className="calnav nx" onClick={() => irMes(mes + 1)} disabled={mes >= meses.length - 1 || !dias} aria-label="Mês seguinte"><Arrow /></button>
          </div>

          <div className="calsem" aria-hidden="true">{SEM.map((s) => <span key={s}>{s}</span>)}</div>

          {dias ? (
            <div key={cur ? `${cur.y}-${cur.m}` : "x"} className={`calgrid ${dir}`} role="grid">
              {grelha.map((k, i) => {
                if (!k) return <span key={`e${i}`} className="cd empty" />;
                const d = porData.get(k);
                const n = livres(d);
                const fora = !d;
                const fechado = !!d?.fechado;
                const cheio = !!d && !fechado && n === 0;
                const ok = !!d && n > 0;
                return (
                  <button
                    key={k}
                    type="button"
                    className={`cd ${ok ? "ok" : ""} ${cheio ? "full" : ""} ${fechado || fora ? "off" : ""} ${k === hoje ? "today" : ""}`}
                    style={{ "--i": i } as React.CSSProperties}
                    aria-pressed={dia === k}
                    disabled={!ok || busy}
                    aria-label={`${cap(longDate(k))}${ok ? `, ${n} horas livres` : cheio ? ", sem horas livres" : ", fechado"}`}
                    onClick={() => escolherDia(k)}
                  >
                    <b>{fromKey(k).getDate()}</b>
                    {ok && <i className="dots" aria-hidden="true">{Array.from({ length: Math.min(n, 3) }, (_, j) => <em key={j} />)}</i>}
                  </button>
                );
              })}
            </div>
          ) : erro ? (
            <p className="hint">Não foi possível carregar a agenda. Tente de novo mais tarde.</p>
          ) : (
            <div className="calgrid skel" aria-hidden="true">{Array.from({ length: 35 }, (_, i) => <span key={i} className="cd" />)}</div>
          )}

          <div className="legend" aria-hidden="true">
            <span><em className="lg ok" />Com horas livres</span>
            <span><em className="lg full" />Cheio ou fechado</span>
          </div>
        </section>

        {escolhido && (
          <section className="glass hours" key={escolhido.data} aria-label="Horas">
            <div className="hhead">
              <span>Horas livres</span>
              <b>{cap(longDate(escolhido.data))}</b>
            </div>
            <div className="hgrid">
              {escolhido.slots.map((s, i) => (
                <button
                  key={s.h}
                  type="button"
                  className="hs"
                  style={{ "--i": i } as React.CSSProperties}
                  disabled={!s.livre || busy || !reference}
                  aria-pressed={hora === s.h}
                  onClick={() => setHora(s.h)}
                >
                  <b>{s.h}</b>
                  <small>{s.livre ? "Livre" : "Ocupado"}</small>
                </button>
              ))}
            </div>
            {state === "taken" && <p className="werr">Essa hora acabou de ser ocupada. Escolha outra.</p>}
          </section>
        )}

        {dia && hora && (
          <section className="sum" key={`${dia}${hora}`}>
            <div className="sumrow">
              <div className="sumdate">
                <small>{MESES[fromKey(dia).getMonth()].slice(0, 3)}</small>
                <b>{fromKey(dia).getDate()}</b>
              </div>
              <div>
                <b>{cap(longDate(dia))} · {hora}</b>
                <p>Avaliação presencial{casa ? ` · ${casa}` : ""}{local ? ` · ${local}` : ""}</p>
              </div>
            </div>
            <button className="cta" type="button" onClick={confirmar} disabled={busy}>
              {state === "sending" ? "A marcar…" : "Confirmar marcação"} <Arrow />
            </button>
          </section>
        )}

        {falha && <p className="werr" role="alert">{falha}</p>}
        {reference && <button className="alt" type="button" disabled={busy} onClick={ligar}>
          {state === "calling" ? "A registar…" : "Prefiro que me liguem"}
        </button>}
      </main>
    </>
  );
}
