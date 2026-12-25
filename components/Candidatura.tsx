"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { COMISSAO, WHATSAPP, eur } from "@/lib/content";
import {
  type Answers, type Field, VALOR_BARRA, AREA_FAIXAS, AREA_NAO_SEI,
  digits, fieldMsg, fieldOk, stopReason, visibleSteps, valorMin, respostasList,
} from "@/lib/form";
import { useFunnel } from "./FunnelProvider";
import { track, trackStd, trackProgress } from "@/lib/track";
import { faixaPreco } from "@/lib/precos";
import { Arrow } from "./ui";

// Mensagem já escrita para o WhatsApp, com o resumo da candidatura.
// Assim a pessoa só confirma o envio — e ficamos logo com o contacto dela.
function waText(a: Answers): string {
  const nome = String(a.nome || "").trim();
  const terreno = a.tipo === "Terreno";
  const L: string[] = ["Olá, Qamar! Quero vender o meu imóvel e avançar com a venda líquida.", ""];
  const imovel = terreno
    ? `Terreno${a.terrenoTipo ? ` · ${a.terrenoTipo}` : ""}`
    : `${a.tipo || "Imóvel"}${a.tipologia ? ` ${a.tipologia}` : ""}`;
  L.push(`• Imóvel: ${imovel}`);
  const zona = [a.freguesia, a.concelho].map((x) => String(x || "").trim()).filter(Boolean).join(", ");
  if (zona) L.push(`• Zona: ${zona}`);
  if (terreno) { if (a.terrenoArea) L.push(`• Área: ${a.terrenoArea}`); }
  else if (a.area) L.push(`• Área: ${String(a.area).trim()} m²`);
  if (!terreno && a.estado) L.push(`• Estado: ${a.estado}`);
  const vN = Number(digits(a.valor)) || 0;
  if (vN) L.push(`• Valor que quero receber: ${eur(vN)}`);
  if (a.prazo) L.push(`• Prazo: ${a.prazo}`);
  L.push("");
  if (nome) L.push(`Sou ${nome}.`);
  if (a.hora) L.push(`Melhor hora para falar: ${String(a.hora).toLowerCase()}.`);
  return L.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

function WhatsIcon() {
  return (
    <svg className="arr" width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M17.5 14.4c-.3-.15-1.77-.87-2.04-.97-.27-.1-.47-.15-.67.15-.2.3-.77.96-.95 1.16-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.14-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51l-.57-.01c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.22 1.36.19 1.87.12.57-.09 1.77-.72 2.02-1.42.25-.7.25-1.29.17-1.42-.07-.13-.27-.2-.57-.35M12.05 21.5h-.01a9.4 9.4 0 01-4.8-1.32l-.34-.2-3.57.93.96-3.48-.22-.36a9.38 9.38 0 01-1.44-5c0-5.18 4.22-9.4 9.42-9.4a9.4 9.4 0 019.4 9.41c0 5.19-4.22 9.41-9.4 9.41m8-17.4A11.33 11.33 0 0012.05.75C5.8.75.72 5.83.72 12.08c0 2 .52 3.95 1.52 5.67L.63 23.25l5.65-1.48a11.3 11.3 0 005.76 1.57h.01c6.25 0 11.33-5.08 11.33-11.33 0-3.03-1.18-5.87-3.32-8.02" />
    </svg>
  );
}

// Passo 3 · Candidatura, uma pergunta de cada vez (abre por cima da oferta).
export default function Candidatura() {
  const router = useRouter();
  const { unlocked, ready, base, campaign } = useFunnel();
  const SAVE = `qamar-candidatura:${base}`;

  const [a, setA] = useState<Answers>({});
  const [idx, setIdx] = useState(0);
  const [dir, setDir] = useState<"f" | "b">("f");
  const [tried, setTried] = useState(false);
  const [stop, setStop] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const [sent, setSent] = useState<null | "wa" | "form">(null);
  const [loaded, setLoaded] = useState(false);
  const [adjusting, setAdjusting] = useState(false); // passo "líquido": caixa inline para mudar o valor
  const [contactMode, setContactMode] = useState<null | "form" | "wa">(null); // último passo: escolha vs formulário
  const titleRef = useRef<HTMLHeadingElement>(null);
  // Respostas mais recentes, para dois toques seguidos não se apagarem um ao outro.
  const live = useRef<Answers>(a);
  live.current = a;
  const timer = useRef<number | undefined>(undefined);

  const steps = useMemo(() => visibleSteps(a), [a]);
  const i = Math.min(idx, steps.length - 1);
  const step = steps[i];
  const last = i === steps.length - 1;

  const close = () => router.push(base, { scroll: false });

  // Só entra quem já viu 30 s do vídeo.
  useEffect(() => {
    if (ready && !unlocked) router.replace(base);
  }, [ready, unlocked, router, base]);

  // Medição (Meta): entrou no quiz, e até que passo chegou (onde desistem).
  const abriuFired = useRef(false);
  const passosFired = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (ready && unlocked && !abriuFired.current) {
      abriuFired.current = true;
      track("AbriuCandidatura", { funil: base.replace(/^\//, "") });
    }
  }, [ready, unlocked, base]);
  useEffect(() => {
    if (!loaded || !unlocked || !step) return;
    if (passosFired.current.has(step.id)) return;
    passosFired.current.add(step.id);
    trackProgress({ passo: i + 1, id: step.id, total: steps.length, funil: base.replace(/^\//, ""), dados: respostasList(live.current) });
  }, [i, step, loaded, unlocked, steps.length, base]);

  // Ao sair da página sem terminar, guarda as respostas já dadas (candidatura
  // inacabada), para a equipa perceber onde desistem. Não envia se já submeteu.
  const flushRef = useRef<{ i: number; id: string; sent: boolean; unlocked: boolean }>({ i, id: step?.id ?? "", sent: false, unlocked });
  flushRef.current = { i, id: step?.id ?? "", sent: !!sent, unlocked };
  useEffect(() => {
    const flush = () => {
      const s = flushRef.current;
      if (s.sent || !s.unlocked) return;
      const dados = respostasList(live.current);
      if (!dados.length) return;
      trackProgress({ passo: s.i + 1, id: s.id, total: steps.length, funil: base.replace(/^\//, ""), dados });
    };
    const onVis = () => { if (document.visibilityState === "hidden") flush(); };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [steps.length, base]);

  // Retoma onde ficou, se fechar e voltar a abrir.
  useEffect(() => {
    try {
      const s = JSON.parse(sessionStorage.getItem(SAVE) || "null");
      if (s?.a) { live.current = s.a; setA(s.a); setIdx(s.idx ?? 0); }
    } catch {}
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (loaded && !sent) { try { sessionStorage.setItem(SAVE, JSON.stringify({ a, idx: i })); } catch {} }
  }, [a, i, loaded, sent]);

  useEffect(() => {
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && router.push(base, { scroll: false });
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", onKey);
      window.clearTimeout(timer.current);
    };
  }, [router, base]);

  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
  }, [i, stop]);

  const update = (k: string, v: string | string[]) => {
    const ans = { ...live.current, [k]: v };
    live.current = ans;
    setA(ans);
    return ans;
  };
  const set = (k: string, v: string | string[]) => { update(k, v); };
  const valorN = Number(digits(a.valor)) || 0;
  const vMin = valorMin(a);
  const vMinTxt = `${vMin.toLocaleString("pt-PT").replace(/\./g, " ")} €`;
  const stepOk = () => {
    // No passo "líquido", se abriu a caixa para ajustar, o novo valor tem de ser válido.
    if (step.id === "liquido" && adjusting && valorN < vMin) return false;
    return step.fields.every((f) => fieldOk(f, a));
  };
  // Caminho do WhatsApp: basta um telemóvel válido.
  const waOk = /^[29]\d{8}$/.test(digits(a.tel));
  const stepStop = (ans: Answers) => {
    for (const f of step.fields) { const r = stopReason(f, ans); if (r) return r; }
    return null;
  };

  function go(n: number, d: "f" | "b") {
    window.clearTimeout(timer.current);
    setDir(d);
    setTried(false);
    setAdjusting(false);
    setContactMode(null);
    setIdx(n);
  }

  function next() {
    const r = stepStop(a);
    if (r) { setDir("f"); setStop(r); return; }
    // Último passo: só o formulário usa o Enter/Continuar (valida); no ecrã de escolha usam-se os botões.
    if (last) { if (contactMode === "form") finishForm(); else if (contactMode === "wa") finishWhatsApp(); return; }
    if (!stepOk()) { setTried(true); setShake((s) => s + 1); return; }
    go(i + 1, "f");
  }

  function back() {
    if (stop) { setDir("b"); setStop(null); return; }
    // Do formulário ou do WhatsApp, voltar atrás regressa ao ecrã de escolha (não ao passo anterior).
    if (last && contactMode) { setContactMode(null); return; }
    if (i === 0) close();
    else go(i - 1, "b");
  }

  function pick(f: Field, v: string) {
    const ans = update(f.k, v);
    // Uma só pergunta de escolha: avança sozinho, depois de mostrar a escolha.
    const solo = step.fields.length === 1 && f.type === "one";
    const stopNow = stopReason(f, ans);
    // Passo da diferença: se quiser ajustar, abre uma caixa aqui mesmo (não volta atrás);
    // se mantiver o valor, continua.
    if (step.id === "liquido" && f.k === "ajustar") {
      window.clearTimeout(timer.current);
      if (v.startsWith("Sim")) {
        setAdjusting(true);
      } else {
        setAdjusting(false);
        timer.current = window.setTimeout(() => go(i + 1, "f"), 340);
      }
      return;
    }
    if (solo || stopNow) {
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => {
        if (stopNow) { setDir("f"); setStop(stopNow); }
        else if (solo) go(i + 1, "f");
      }, 340);
    }
  }

  function toggle(f: Extract<Field, { type: "many" }>, v: string) {
    const cur = Array.isArray(live.current[f.k]) ? (live.current[f.k] as string[]) : [];
    let nextV: string[];
    if (cur.includes(v)) nextV = cur.filter((x) => x !== v);
    else if (v === f.none) nextV = [v];
    else nextV = [...cur.filter((x) => x !== f.none), v];
    set(f.k, nextV);
  }

  // Escolher uma faixa de área (ou "não sei") avança sozinho, como uma pergunta de escolha.
  function pickArea(f: Field, v: string) {
    update(f.k, v);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { if (!last) go(i + 1, "f"); }, 340);
  }

  const savedRef = useRef(false);
  // Guarda a candidatura no CRM. Devolve a promessa do pedido, para quem precise
  // de esperar que termine antes de sair da página (ex.: abrir o WhatsApp).
  function sendLead(): Promise<void> {
    if (savedRef.current) return Promise.resolve();
    savedRef.current = true;
    const body = { ...a, funil: base.replace(/^\//, ""), tel: digits(a.tel), valor: digits(a.valor) };
    // Meta Pixel: lead com o valor pedido (para otimizar por leads de maior valor).
    trackStd("Lead", { value: Number(digits(a.valor)) || 0, currency: "EUR", content_name: body.funil });
    try { sessionStorage.removeItem(SAVE); } catch {}
    try {
      return fetch("/api/candidatura", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, ...campaign, videoDesbloqueado: unlocked }),
        keepalive: true,
      }).then(() => {}).catch(() => {});
    } catch {
      return Promise.resolve();
    }
  }

  // WhatsApp: pede só o telemóvel, guarda no CRM e abre a conversa. Não pede nome nem hora.
  async function finishWhatsApp(): Promise<boolean> {
    if (!waOk) { setTried(true); setShake((s) => s + 1); return false; }
    setSent("wa");
    // Esperar que o lead seja mesmo guardado ANTES de sair para o WhatsApp: no
    // navegador do Instagram os pedidos keepalive morrem na navegação e a lead
    // perdia-se. Limite de 2,5 s para não prender ninguém se a rede falhar.
    await Promise.race([sendLead(), new Promise((r) => setTimeout(r, 2500))]);
    window.location.href = waHref;
    return true;
  }

  // Formulário: valida nome + hora, guarda no CRM e mostra a confirmação (sem WhatsApp).
  function finishForm(): boolean {
    if (!stepOk()) { setTried(true); setShake((s) => s + 1); return false; }
    sendLead();
    setSent("form");
    return true;
  }

  const bad = (f: Field) => tried && !fieldOk(f, a);
  const waHref = `${WHATSAPP.href}?text=${encodeURIComponent(waText(a))}`;

  function renderField(f: Field, fi: number) {
    const msg = f.type === "money" ? `Indique o valor que quer receber (a partir de ${vMinTxt}).` : fieldMsg[f.type];
    const err = bad(f) && <div className="werr" role="alert">{msg}</div>;
    const label = "label" in f && f.label && f.type !== "check" ? <div className="wlab">{f.label}</div> : null;

    if (f.type === "one" || f.type === "many") {
      const multi = f.type === "many";
      const chosen = (v: string) => (multi ? ((a[f.k] as string[]) || []).includes(v) : a[f.k] === v);
      return (
        <div className={`wf ${bad(f) ? "bad" : ""}`} key={f.k}>
          {label}
          <div className={`opts c${f.type === "one" ? f.cols ?? 1 : 1}`} role={multi ? "group" : "radiogroup"} aria-label={f.label ?? step.title}>
            {f.opts.map((o, oi) => (
              <button
                key={o.v}
                type="button"
                className={`opt ${multi ? "sq" : ""}`}
                role={multi ? "checkbox" : "radio"}
                aria-checked={chosen(o.v)}
                style={{ "--i": fi * 3 + oi } as React.CSSProperties}
                onClick={() => (multi ? toggle(f, o.v) : pick(f, o.v))}
              >
                <span className="mark" aria-hidden="true">
                  <svg viewBox="0 0 24 24"><path d="M6 12.5l4 4 8-9" /></svg>
                </span>
                <span className="otxt">{o.v}</span>
              </button>
            ))}
          </div>
          {err}
        </div>
      );
    }

    if (f.type === "area") {
      const cur = String(a[f.k] ?? "");
      const exato = /^\d+$/.test(cur);
      return (
        <div className={`wf ${bad(f) ? "bad" : ""}`} key={f.k}>
          <label className="wlab" htmlFor="w-area">{f.label}</label>
          <div className="winput">
            <input
              id="w-area" inputMode="numeric" autoComplete="off" placeholder={f.placeholder}
              value={exato ? cur : ""} autoFocus
              onChange={(e) => set(f.k, digits(e.target.value).slice(0, 4))}
            />
            {exato && fieldOk(f, a) && <i className="ok" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 12.5l4 4 8-9" /></svg></i>}
          </div>
          <div className="areaor">ou escolha uma opção</div>
          <div className="areafx" role="group" aria-label="Faixa de área">
            {AREA_FAIXAS.map((o) => (
              <button key={o} type="button" className={`achip ${cur === o ? "on" : ""}`} onClick={() => pickArea(f, o)}>{o}</button>
            ))}
            <button type="button" className={`achip wide ${cur === AREA_NAO_SEI ? "on" : ""}`} onClick={() => pickArea(f, AREA_NAO_SEI)}>{AREA_NAO_SEI}</button>
          </div>
          {err}
        </div>
      );
    }

    if (f.type === "money") {
      const shown = valorN ? valorN.toLocaleString("pt-PT").replace(/\./g, " ") : "";
      const faixa = faixaPreco(a);
      const areaRaw = String(a.area ?? "");
      const semM2 = areaRaw === AREA_NAO_SEI;
      // Só mostramos m² quando a pessoa os deu (escritos ou numa faixa). Sem m², não inventamos:
      // passa a ser a média de preço da tipologia naquela zona.
      const faixaArea = /^\d+$/.test(areaRaw)
        ? `${areaRaw} m²`
        : (AREA_FAIXAS as readonly string[]).includes(areaRaw)
          ? areaRaw
          : null;
      return (
        <div className={`wf ${bad(f) ? "bad" : ""}`} key={f.k}>
          {faixa && (
            <div className="mref">
              <div className="mreft">
                {faixaArea
                  ? <>Referência de mercado · {String(a.tipo)}{a.tipologia ? ` ${a.tipologia}` : ""} em {faixa.local} · {faixaArea}</>
                  : <>Preço médio · {String(a.tipo)}{a.tipologia ? ` ${a.tipologia}` : ""} em {faixa.local}</>}
              </div>
              <div className="mreffx">
                {eur(faixa.baixo)} <span aria-hidden="true">–</span> {eur(faixa.alto)}
              </div>
              <div className="mrefpick" role="group" aria-label="Escolher um valor dentro da faixa">
                <button type="button" onClick={() => set(f.k, String(faixa.baixo))}>{eur(faixa.baixo)}</button>
                <button type="button" className="rec" onClick={() => set(f.k, String(faixa.meio))}>
                  {eur(faixa.meio)}
                </button>
                <button type="button" onClick={() => set(f.k, String(faixa.alto))}>{eur(faixa.alto)}</button>
              </div>
              <small>
                Valor indicativo (~{faixa.m2.toLocaleString("pt-PT").replace(/\./g, " ")} €/m²): pode ter
                desvios conforme o estado da casa, mas vem da média de custo por m² da sua zona.{" "}
                {faixa.estimado && (semM2
                  ? `Como não indicou os m², este é o preço médio de um ${a.tipologia} na sua zona — com os metros certos afinamos o valor para a sua casa. `
                  : "Esta estimativa fica mais certa com os m² exatos da casa. ")}
                Escolha o valor que quer receber — o estudo de mercado confirma-o consigo.
              </small>
            </div>
          )}
          <div className="money">
            <input
              id="valor" aria-label="Valor que quer receber" inputMode="numeric" placeholder="200 000"
              value={shown} autoFocus
              onChange={(e) => set(f.k, digits(e.target.value).slice(0, 9))}
            />
            <span>€</span>
          </div>
          <input
            className="mrange" type="range" min={vMin} max={VALOR_BARRA} step={5000}
            value={Math.min(Math.max(valorN || 200000, vMin), VALOR_BARRA)}
            aria-label="Ajustar valor"
            onChange={(e) => set(f.k, e.target.value)}
          />
          <div className="mscale"><span>{vMinTxt}</span><span>500 000 €+</span></div>
          <p className="mmore">Quer pedir mais de 500 000 €? Escreva o valor em cima — não há limite.</p>
          {valorN >= vMin && (
            <div className="mnote" key={valorN > 0 ? "on" : "off"}>
              <b>Fica com {eur(valorN)} por inteiro.</b>
            </div>
          )}
          {err}
        </div>
      );
    }

    if (f.type === "check") {
      return (
        <label className={`wcheck ${bad(f) ? "bad" : ""}`} key={f.k}>
          <input type="checkbox" checked={a[f.k] === "sim"} onChange={(e) => set(f.k, e.target.checked ? "sim" : "")} />
          <span className="box" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 12.5l4 4 8-9" /></svg></span>
          <span>{f.label}</span>
        </label>
      );
    }

    // texto, telefone, e-mail
    const id = `w-${f.k}`;
    const props =
      f.type === "tel" ? { type: "tel", inputMode: "tel" as const, autoComplete: "tel-national", placeholder: "912 345 678" }
      : f.type === "email" ? { type: "email", inputMode: "email" as const, autoComplete: "email", placeholder: "nome@exemplo.pt" }
      : { type: "text", inputMode: f.k === "area" ? ("numeric" as const) : undefined, autoComplete: f.auto, placeholder: f.placeholder };
    return (
      <div className={`wf ${bad(f) ? "bad" : ""}`} key={f.k}>
        <label className="wlab" htmlFor={id}>{f.label}</label>
        <div className={f.type === "tel" ? "winput tel" : "winput"}>
          {f.type === "tel" && <span>+351</span>}
          <input id={id} {...props} value={(a[f.k] as string) || ""} onChange={(e) => set(f.k, e.target.value)} />
          {fieldOk(f, a) && <i className="ok" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 12.5l4 4 8-9" /></svg></i>}
        </div>
        {err}
      </div>
    );
  }

  const progress = sent ? 1 : (i + (stepOk() ? 1 : 0.35)) / steps.length;

  return (
    <div className="sheet" onClick={(e) => e.target === e.currentTarget && close()}>
      <form
        className="wiz" role="dialog" aria-modal="true" aria-labelledby="wt" noValidate
        onSubmit={(e) => { e.preventDefault(); if (!sent) next(); }}
      >
        <header className="wtop">
          <button type="button" className="wnav" onClick={back} aria-label={i === 0 && !stop ? "Fechar" : "Voltar"} disabled={!!sent}>
            <Arrow />
          </button>
          <div className="wbar" aria-hidden="true">
            <i style={{ transform: `scaleX(${Math.max(0.04, progress)})` }} />
          </div>
          <button type="button" className="wnav x" onClick={close} aria-label="Fechar">×</button>
        </header>

        <div className="wbody">
          {sent ? (
            <div className="wdone" role="status">
              <svg className="draw" viewBox="0 0 64 64" aria-hidden="true">
                <circle cx="32" cy="32" r="29" />
                <path d="M19 33l9 9 17-19" />
              </svg>
              {sent === "form" ? (
                <>
                  <h3 id="wt">Candidatura enviada!</h3>
                  <p>Recebemos o seu pedido. A nossa equipa entra em contacto consigo no próprio dia.</p>
                  <a className="alt" href={waHref}>Prefere já? Falar por WhatsApp</a>
                </>
              ) : (
                <>
                  <h3 id="wt">A abrir o WhatsApp…</h3>
                  <p>Envie a mensagem e falamos hoje.</p>
                  <a className="alt" href={waHref}>Falar com a Qamar</a>
                </>
              )}
            </div>
          ) : stop ? (
            <div className={`wstep ${dir}`} key="stop">
              <div className="wstopi" aria-hidden="true">!</div>
              <h3 id="wt" ref={titleRef} tabIndex={-1}>Por agora, não conseguimos ajudar.</h3>
              <p className="whint">{stop}</p>
              <p className="whint">Se se enganou na resposta, volte atrás e corrija.</p>
            </div>
          ) : step.id === "contacto" ? (
            <div className={`wstep ${dir}`} key="contacto">
              <div className="wcount">Pergunta {i + 1} de {steps.length}</div>
              {contactMode === "form" ? (
                <>
                  <h3 id="wt" ref={titleRef} tabIndex={-1}>Deixe os seus dados</h3>
                  <p className="whint">Preenchemos a sua candidatura e a nossa equipa entra em contacto consigo no próprio dia.</p>
                  <div className="wfields" key={shake} data-shake={shake > 0 && tried ? "" : undefined}>
                    {step.fields.map(renderField)}
                  </div>
                </>
              ) : contactMode === "wa" ? (
                <>
                  <h3 id="wt" ref={titleRef} tabIndex={-1}>O seu telemóvel</h3>
                  <p className="whint">Deixe o número para não perdermos o contacto. Abrimos o WhatsApp logo a seguir.</p>
                  <div className="wfields" key={shake} data-shake={shake > 0 && tried ? "" : undefined}>
                    {step.fields.filter((f) => f.k === "tel").map(renderField)}
                  </div>
                </>
              ) : (
                <>
                  <h3 id="wt" ref={titleRef} tabIndex={-1}>Como prefere avançar?</h3>
                  <p className="whint">Escolha a forma mais cómoda — respondemos no próprio dia.</p>
                  <div className="wpick">
                    <button type="button" className="wpick-b wa" onClick={() => setContactMode("wa")}>
                      <span className="wpick-t"><WhatsIcon /> Enviar pelo WhatsApp</span>
                      <small>Deixa só o telemóvel e abrimos a conversa com o pedido já escrito.</small>
                    </button>
                    <button type="button" className="wpick-b" onClick={() => setContactMode("form")}>
                      <span className="wpick-t">Preencher formulário</span>
                      <small>Deixe o nome, o telemóvel e a melhor hora, e a nossa equipa liga-lhe.</small>
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className={`wstep ${dir}`} key={step.id}>
              <div className="wcount">Pergunta {i + 1} de {steps.length}</div>
              <h3 id="wt" ref={titleRef} tabIndex={-1}>{step.title}</h3>
              {step.hint && <p className="whint">{step.hint}</p>}
              {step.id === "liquido" && (
                <div className="cmp">
                  <div className="cmprow">
                    <span>Com uma imobiliária tradicional</span>
                    <b>{eur(valorN - valorN * COMISSAO)}</b>
                    <small>depois da comissão habitual (≈5 % + IVA)</small>
                  </div>
                  <div className="cmprow hl">
                    <span>Com a venda líquida da Qamar</span>
                    <b>{eur(valorN)}</b>
                    <small>recebe o valor por inteiro</small>
                  </div>
                  <p className="cmpdiff">São {eur(valorN * COMISSAO)} a mais no seu bolso.</p>
                </div>
              )}
              <div className="wfields" key={shake} data-shake={shake > 0 && tried ? "" : undefined}>
                {step.fields.map(renderField)}
              </div>
              {step.id === "liquido" && adjusting && (
                <div className="cmpadj">
                  <label htmlFor="valoraj">Escreva o novo valor que quer receber</label>
                  <div className="money">
                    <input
                      id="valoraj"
                      aria-label="Novo valor que quer receber"
                      inputMode="numeric"
                      placeholder={vMinTxt}
                      autoFocus
                      value={valorN ? valorN.toLocaleString("pt-PT").replace(/\./g, " ") : ""}
                      onChange={(e) => set("valor", digits(e.target.value).slice(0, 9))}
                    />
                    <span>€</span>
                  </div>
                  {valorN > 0 && valorN < vMin && <p className="whint">A partir de {vMinTxt}.</p>}
                </div>
              )}
            </div>
          )}
        </div>

        {!sent && (stop || !last || contactMode) && (
          <footer className="wfoot">
            {stop ? (
              <>
                <button type="button" className="cta" onClick={back}>Mudar a resposta</button>
                <a className="alt" href={WHATSAPP.href}>Falar por WhatsApp</a>
              </>
            ) : last && contactMode === "wa" ? (
              <button
                type="button"
                className={`cta wa ${waOk ? "" : "dim"}`}
                onClick={() => finishWhatsApp()}
              >
                <WhatsIcon /> Abrir WhatsApp
              </button>
            ) : last ? (
              <button
                type="button"
                className={`cta ${stepOk() ? "" : "dim"}`}
                onClick={() => finishForm()}
              >
                Enviar candidatura <Arrow />
              </button>
            ) : (
              <button type="submit" className={`cta ${stepOk() ? "" : "dim"}`}>
                Continuar <Arrow />
              </button>
            )}
          </footer>
        )}
      </form>
    </div>
  );
}
