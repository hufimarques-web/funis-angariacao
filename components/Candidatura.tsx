"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { COMISSAO, WHATSAPP, eur } from "@/lib/content";
import {
  type Answers, type Field, VALOR_BARRA, AREA_FAIXAS, AREA_NAO_SEI,
  digits, fieldMsg, fieldOk, stopReason, visibleSteps, valorMin, respostasList,
} from "@/lib/form";
import { useFunnel } from "./FunnelProvider";
import { track, trackStd, trackProgress, sid } from "@/lib/track";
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
  else if (a.area) { const ar = String(a.area).trim(); L.push(`• Área: ${/m²/.test(ar) ? ar : `${ar} m²`}`); }
  if (!terreno && a.estado) L.push(`• Estado: ${a.estado}`);
  const vN = Number(digits(a.valor)) || 0;
  if (vN) L.push(`• Valor que quero receber: ${eur(vN)}`);
  if (a.prazo) L.push(`• Prazo: ${a.prazo}`);
  L.push("");
  if (nome) L.push(`Sou ${nome}.`);
  if (a.hora) L.push(`Melhor hora para falar: ${String(a.hora).toLowerCase()}.`);
  return L.join("\n").replace(/\n{3,}/g, "\n\n").trim();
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
  const [sending, setSending] = useState(false);
  const [sendErr, setSendErr] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [adjusting, setAdjusting] = useState(false); // passo "líquido": caixa inline para mudar o valor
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
  const primeiroNome = String(a.nome || "").trim().split(/\s+/)[0] || "";
  const stepStop = (ans: Answers) => {
    for (const f of step.fields) { const r = stopReason(f, ans); if (r) return r; }
    return null;
  };

  function go(n: number, d: "f" | "b") {
    window.clearTimeout(timer.current);
    setDir(d);
    setTried(false);
    setAdjusting(false);
    setIdx(n);
  }

  function next() {
    const r = stepStop(a);
    if (r) { setDir("f"); setStop(r); return; }
    // Último passo (enviar): o Enter/Continuar envia a candidatura.
    if (last) { finishForm(); return; }
    if (!stepOk()) { setTried(true); setShake((s) => s + 1); return; }
    go(i + 1, "f");
  }

  function back() {
    if (stop) { setDir("b"); setStop(null); return; }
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

  const pixelRef = useRef(false);
  // Envia a candidatura. Devolve TRUE só quando o servidor confirma que guardou o lead
  // (ok:true) — é isso que deixa mostrar o ecrã de sucesso. Nunca mostramos "enviada"
  // sem confirmação. O sendBeacon é um backup que sobrevive à navegação; o servidor
  // deduplica, por isso enviar pelas duas vias nunca cria leads a dobrar.
  async function sendLead(): Promise<boolean> {
    const body = { ...a, funil: base.replace(/^\//, ""), tel: digits(a.tel), valor: digits(a.valor) };
    if (!pixelRef.current) {
      pixelRef.current = true;
      // Meta Pixel: lead com o valor pedido (uma só vez, mesmo que haja repetição).
      trackStd("Lead", { value: Number(digits(a.valor)) || 0, currency: "EUR", content_name: body.funil });
      try { sessionStorage.removeItem(SAVE); } catch {}
    }
    const payload = JSON.stringify({ ...body, ...campaign, videoDesbloqueado: unlocked, sessionId: sid() });
    try {
      if (typeof navigator !== "undefined" && navigator.sendBeacon) {
        navigator.sendBeacon("/api/candidatura", new Blob([payload], { type: "application/json" }));
      }
    } catch {}
    try {
      const r = await fetch("/api/candidatura", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
        keepalive: true,
      });
      return r.ok;
    } catch {
      return false;
    }
  }

  // Enviar: espera a confirmação do servidor ANTES de mostrar "enviada". Se falhar,
  // tenta de novo e, se mesmo assim falhar, mostra erro + WhatsApp (nunca perde o lead).
  async function finishForm(): Promise<void> {
    if (sending) return;
    setSending(true); setSendErr(false);
    let ok = await sendLead();
    if (!ok) { await new Promise((r) => setTimeout(r, 900)); ok = await sendLead(); }
    setSending(false);
    if (ok) setSent("form");
    else setSendErr(true);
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
              id="valor" aria-label="Valor que quer receber" inputMode="numeric" autoComplete="off" placeholder="200 000"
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
    // autoComplete="off" (e sem type="tel"/"email") para o browser do Instagram não
    // achar que é um formulário de contactos e oferecer "Save info with Meta".
    // O teclado certo mantém-se pelo inputMode.
    const props =
      f.type === "tel" ? { type: "text", inputMode: "tel" as const, autoComplete: "off", placeholder: "912 345 678" }
      : f.type === "email" ? { type: "text", inputMode: "email" as const, autoComplete: "off", placeholder: "nome@exemplo.pt" }
      : { type: "text", inputMode: f.k === "area" ? ("numeric" as const) : undefined, autoComplete: "off", placeholder: f.placeholder };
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
        className="wiz" role="dialog" aria-modal="true" aria-labelledby="wt" noValidate autoComplete="off"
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
          ) : step.id === "enviar" ? (
            <div className={`wstep ${dir}`} key="enviar">
              <h3 id="wt" ref={titleRef} tabIndex={-1}>{primeiroNome ? `Tudo pronto, ${primeiroNome}.` : "Tudo pronto."}</h3>
              <p className="whint">A candidatura é <b>gratuita e sem compromisso</b>. Confirme o envio e a nossa equipa entra em contacto consigo no próprio dia.</p>
              {valorN > 0 && (
                <div className="cmp">
                  <div className="cmprow hl">
                    <span>Vai receber, por inteiro</span>
                    <b>{eur(valorN)}</b>
                    <small>o valor que escolheu</small>
                  </div>
                </div>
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

        {!sent && (
          <footer className="wfoot">
            {stop ? (
              <>
                <button type="button" className="cta" onClick={back}>Mudar a resposta</button>
                <a className="alt" href={WHATSAPP.href}>Falar por WhatsApp</a>
              </>
            ) : last ? (
              // Só o "Enviar candidatura" antes de submeter: todos passam pelo caminho
              // fiável. O WhatsApp é oferecido depois (confirmação) OU se o envio falhar.
              <>
                <button type="button" className="cta" onClick={() => finishForm()} disabled={sending} aria-busy={sending}>
                  {sending ? "A enviar…" : <>Enviar candidatura grátis <Arrow /></>}
                </button>
                {sendErr && (
                  <>
                    <p className="werr" role="alert">Não conseguimos confirmar o envio. Tente outra vez ou fale já connosco — não perdemos o seu pedido.</p>
                    <a className="alt" href={waHref}>Falar por WhatsApp</a>
                  </>
                )}
              </>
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
