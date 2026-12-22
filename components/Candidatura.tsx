"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { COMISSAO, WHATSAPP, eur } from "@/lib/content";
import {
  type Answers, type Field, VALOR_BARRA,
  digits, fieldMsg, fieldOk, stopReason, visibleSteps, valorMin,
} from "@/lib/form";
import { useFunnel } from "./FunnelProvider";
import { track, trackStd } from "@/lib/track";
import { faixaPreco } from "@/lib/precos";
import { Arrow } from "./ui";

// Passo 3 · Candidatura, uma pergunta de cada vez (abre por cima da oferta).
export default function Candidatura() {
  const router = useRouter();
  const { setLead, unlocked, ready, base, campaign } = useFunnel();
  const SAVE = `qamar-candidatura:${base}`;

  const [a, setA] = useState<Answers>({});
  const [idx, setIdx] = useState(0);
  const [dir, setDir] = useState<"f" | "b">("f");
  const [tried, setTried] = useState(false);
  const [stop, setStop] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [sendError, setSendError] = useState(false);
  const [loaded, setLoaded] = useState(false);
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
    track("CandidaturaPasso", { passo: i + 1, id: step.id, total: steps.length, funil: base.replace(/^\//, "") });
  }, [i, step, loaded, unlocked, steps.length, base]);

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
  const stepOk = () => step.fields.every((f) => fieldOk(f, a));
  const stepStop = (ans: Answers) => {
    for (const f of step.fields) { const r = stopReason(f, ans); if (r) return r; }
    return null;
  };

  function go(n: number, d: "f" | "b") {
    window.clearTimeout(timer.current);
    setDir(d);
    setTried(false);
    setIdx(n);
  }

  function next() {
    const r = stepStop(a);
    if (r) { setDir("f"); setStop(r); return; }
    if (!stepOk()) { setTried(true); setShake((s) => s + 1); return; }
    if (last) submit();
    else go(i + 1, "f");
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
    // Passo da diferença: se quiser ajustar, volta ao passo do valor; se não, continua.
    if (step.id === "liquido" && f.k === "ajustar") {
      window.clearTimeout(timer.current);
      const voltar = v.startsWith("Sim");
      timer.current = window.setTimeout(() => {
        if (voltar) {
          const vi = steps.findIndex((s) => s.id === "valor");
          go(vi >= 0 ? vi : Math.max(0, i - 1), "b");
        } else {
          go(i + 1, "f");
        }
      }, 340);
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

  async function submit() {
    setSending(true);
    setSendError(false);
    const body = { ...a, funil: base.replace(/^\//, ""), tel: digits(a.tel), valor: digits(a.valor) };
    try {
      const r = await fetch("/api/candidatura", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, ...campaign, videoDesbloqueado: unlocked }),
      });
      if (!r.ok) throw new Error();
      const j = await r.json().catch(() => ({}));
      if (j.ok !== true || typeof j.ref !== "string" || !j.ref) throw new Error();
      // Meta Pixel: lead com o valor pedido (para otimizar por leads de maior valor).
      trackStd("Lead", { value: Number(digits(a.valor)) || 0, currency: "EUR", content_name: body.funil });
      // `ref` é o número da angariação no CRM, para a marcação ficar ligada a ela.
      setLead({ ...body, nome: String(a.nome).trim(), tel: digits(a.tel), concelho: String(a.concelho), ref: typeof j.ref === "string" ? j.ref : "" });
      try { sessionStorage.removeItem(SAVE); } catch {}
      setSent(true);
      timer.current = window.setTimeout(() => router.push(`${base}/marcacao`), 1500);
    } catch {
      setSendError(true);
      setSending(false);
    }
  }

  const bad = (f: Field) => tried && !fieldOk(f, a);
  const valorN = Number(digits(a.valor)) || 0;
  const vMin = valorMin(a);
  const vMinTxt = `${vMin.toLocaleString("pt-PT").replace(/\./g, " ")} €`;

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

    if (f.type === "money") {
      const shown = valorN ? valorN.toLocaleString("pt-PT").replace(/\./g, " ") : "";
      const faixa = faixaPreco(a);
      return (
        <div className={`wf ${bad(f) ? "bad" : ""}`} key={f.k}>
          {faixa && (
            <div className="mref">
              <div className="mreft">
                Referência de mercado · {String(a.tipo)}{a.tipologia ? ` ${a.tipologia}` : ""} em {faixa.local} · {faixa.area} m²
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
                desvios conforme o estado da casa, mas vem da média de custo por m² da sua zona.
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
              <b>Fica com {eur(valorN)} por inteiro.</b> A comissão de mediação costuma rondar
              os {eur(valorN * COMISSAO)} (≈5 % + IVA) sobre um valor destes. Aqui, a nossa
              remuneração é paga por cima, pelo comprador, e não sai do que pediu.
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
        onSubmit={(e) => { e.preventDefault(); if (!sending && !sent) next(); }}
      >
        <header className="wtop">
          <button type="button" className="wnav" onClick={back} aria-label={i === 0 && !stop ? "Fechar" : "Voltar"} disabled={sending || sent}>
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
              <h3 id="wt">Candidatura enviada.</h3>
              <p>Vamos analisar a sua casa e responder hoje.</p>
            </div>
          ) : stop ? (
            <div className={`wstep ${dir}`} key="stop">
              <div className="wstopi" aria-hidden="true">!</div>
              <h3 id="wt" ref={titleRef} tabIndex={-1}>Por agora, não conseguimos ajudar.</h3>
              <p className="whint">{stop}</p>
              <p className="whint">Se se enganou na resposta, volte atrás e corrija.</p>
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
            ) : (
              <>
                {sendError && <div className="werr" role="alert">Não foi possível enviar. Tente outra vez.</div>}
                <button type="submit" className={`cta ${stepOk() ? "" : "dim"}`} disabled={sending}>
                  {sending ? "A enviar…" : last ? "Enviar candidatura" : "Continuar"} <Arrow />
                </button>
              </>
            )}
          </footer>
        )}
      </form>
    </div>
  );
}
