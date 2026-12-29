"use client";

/* Learn: articles, newest first, and two short focus games whose best scores
   are kept on this device. */

import { useEffect, useMemo, useRef, useState } from "react";
import da from "@/components/app/Data.module.css";
import lf from "@/components/app/Learn.module.css";
import { getAllPosts, fmtDate } from "@/utils/blogs";

/* ---------- local high-score helpers ---------- */
const readBest = (k) => {
  try { return Number(localStorage.getItem(k)) || 0; } catch { return 0; }
};
const writeBest = (k, v) => {
  try { localStorage.setItem(k, String(v)); } catch {}
};

/* ---------- shared game frame ---------- */
function GameCard({ title, sub, best, tone, children }) {
  return (
    <section className={lf.game} data-tone={tone}>
      <div className={lf.gameHead}>
        <div>
          <h2>{title}</h2>
          <p>{sub}</p>
        </div>
        {best > 0 && <span>Best <b className="st-num">{best}</b></span>}
      </div>
      {children}
    </section>
  );
}

/* 3-2-1 before a run, so the first target / question is fair */
function useCountdown(onDone) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!n) return undefined;
    const t = setTimeout(() => { if (n === 1) { setN(0); onDone(); } else setN(n - 1); }, 700);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n]);
  return [n, () => setN(3)];
}

function Countdown({ n }) {
  return (
    <div className={lf.overlay}>
      <span key={n} className={lf.count} aria-live="assertive">{n}</span>
      <small>Get ready</small>
    </div>
  );
}

/* ---------- Reflex game (30s round) ---------- */
const REFLEX_SECS = 30;
const TARGET_LIFE = 1100; // ms a target stays before it counts as a miss

function ReflexGame() {
  const [phase, setPhase] = useState("idle"); // idle | countdown | playing | done
  const [timeLeft, setTimeLeft] = useState(REFLEX_SECS);
  const [hits, setHits] = useState(0);
  const [misses, setMisses] = useState(0);
  const [pos, setPos] = useState({ x: 50, y: 50, id: 0 });
  const [best, setBest] = useState(0);
  const [newBest, setNewBest] = useState(false);
  const appearedRef = useRef(0);
  const sumRef = useRef(0);
  const fastRef = useRef(Infinity);
  const expireRef = useRef(null);

  useEffect(() => setBest(readBest("jx-lf-reflex-best")), []);

  const place = () => {
    clearTimeout(expireRef.current);
    setPos((p) => ({ x: 10 + Math.random() * 80, y: 18 + Math.random() * 68, id: p.id + 1 }));
    appearedRef.current = performance.now();
    // a target you don't hit in time is a miss, then the next one appears
    expireRef.current = setTimeout(() => { setMisses((m) => m + 1); place(); }, TARGET_LIFE);
  };
  const begin = () => {
    sumRef.current = 0; fastRef.current = Infinity;
    setHits(0); setMisses(0); setNewBest(false); setTimeLeft(REFLEX_SECS); setPhase("playing"); place();
  };
  const [count, startCountdown] = useCountdown(begin);
  const start = () => { setPhase("countdown"); startCountdown(); };

  // countdown clock
  useEffect(() => {
    if (phase !== "playing") return undefined;
    if (timeLeft <= 0) {
      clearTimeout(expireRef.current);
      setPhase("done");
      if (hits > best) { writeBest("jx-lf-reflex-best", hits); setBest(hits); setNewBest(true); }
      return undefined;
    }
    const t = setTimeout(() => setTimeLeft((x) => x - 1), 1000);
    return () => clearTimeout(t);
  }, [phase, timeLeft, hits, best]);
  useEffect(() => () => clearTimeout(expireRef.current), []);

  const hit = (e) => {
    e.stopPropagation();
    if (phase !== "playing") return;
    const dt = performance.now() - appearedRef.current;
    if (dt > 0) { sumRef.current += dt; if (dt < fastRef.current) fastRef.current = dt; }
    setHits((h) => h + 1);
    place();
    try { navigator.vibrate?.(8); } catch {}
  };
  // tapping empty space is a miss too
  const missTap = () => { if (phase === "playing") setMisses((m) => m + 1); };

  const avg = hits ? sumRef.current / hits : 0;
  const fastest = Number.isFinite(fastRef.current) ? fastRef.current : 0;
  const acc = hits + misses ? Math.round((hits / (hits + misses)) * 100) : 0;
  const rating =
    !hits ? "No hits this round"
    : avg < 350 ? "Very fast"
    : avg < 500 ? "Quick"
    : avg < 700 ? "Steady"
    : "A slow start";

  return (
    <GameCard tone="peach" title="Quick hands" sub={`Hit each target before it goes. ${REFLEX_SECS} seconds.`} best={best}>
      <div className={lf.stage} data-playing={phase === "playing" || undefined} onClick={missTap}>
        {phase === "playing" && (
          <>
            <div className={lf.hud}>
              <span><b>{hits}</b> hits</span>
              <span><b>{acc}%</b> accuracy</span>
              <span><b>{timeLeft}s</b> left</span>
            </div>
            <div className={lf.timebar} aria-hidden="true"><i style={{ width: `${(timeLeft / REFLEX_SECS) * 100}%` }} /></div>
            <button
              key={pos.id}
              type="button"
              onClick={hit}
              aria-label="Target, tap it"
              className={lf.target}
              style={{ left: `${pos.x}%`, top: `${pos.y}%`, "--life": `${TARGET_LIFE}ms` }}
            />
          </>
        )}

        {phase === "countdown" && count > 0 && <Countdown n={count} />}

        {phase === "idle" && (
          <div className={lf.intro}>
            <b>How fast can you react?</b>
            <p>A target shows up somewhere in this box for about a second. Stray taps count against you.</p>
            <button type="button" className="st-btn" onClick={(e) => { e.stopPropagation(); start(); }}>Start</button>
          </div>
        )}

        {phase === "done" && (
          <div className={lf.result} onClick={(e) => e.stopPropagation()}>
            {newBest && <span className={lf.newBest}>New best</span>}
            <b className={lf.resultBig}>{hits} <small>hits</small></b>
            <span className={lf.rating}>{rating}</span>
            <div className={lf.resultStats}>
              <div><span>Average</span><b>{avg ? `${Math.round(avg)} ms` : "None"}</b></div>
              <div><span>Fastest</span><b>{fastest ? `${Math.round(fastest)} ms` : "None"}</b></div>
              <div><span>Accuracy</span><b>{acc}%</b></div>
            </div>
            <button type="button" className="st-btn" onClick={start}>Play again</button>
          </div>
        )}
      </div>
    </GameCard>
  );
}

/* ---------- Mental math streak ---------- */
const OPS = [
  { id: "add", sym: "+", label: "Addition" },
  { id: "subtract", sym: "−", label: "Subtraction" },
  { id: "multiply", sym: "×", label: "Multiplication" },
  { id: "divide", sym: "÷", label: "Division" },
  { id: "mixed", sym: "∑", label: "Mixed" },
];
const rnd = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

/* difficulty scales with `level` (rises every 5 correct answers) */
function genQuestion(op, level = 0) {
  const realOp = op === "mixed" ? ["add", "subtract", "multiply", "divide"][rnd(0, 3)] : op;
  const L = Math.min(level, 8);
  if (realOp === "add") { const hi = 20 + L * 15; const a = rnd(2, hi), b = rnd(2, hi); return { a, b, sym: "+", answer: a + b }; }
  if (realOp === "subtract") { const hi = 20 + L * 15; const a = rnd(10, hi), b = rnd(2, a); return { a, b, sym: "−", answer: a - b }; }
  if (realOp === "multiply") { const hi = 9 + L * 2; const a = rnd(2, hi), b = rnd(2, hi); return { a, b, sym: "×", answer: a * b }; }
  const hi = 9 + L * 2; const b = rnd(2, hi), q = rnd(2, hi); return { a: b * q, b, sym: "÷", answer: q };
}
// seconds per question: generous at first, tighter as the level rises
const qSeconds = (level) => Math.max(5, 10 - level);

function CalcGame() {
  const [op, setOp] = useState("mixed");
  const [phase, setPhase] = useState("idle"); // idle | countdown | playing | done
  const [score, setScore] = useState(0);
  const [q, setQ] = useState(null);
  const [val, setVal] = useState("");
  const [best, setBest] = useState(0);
  const [newBest, setNewBest] = useState(false);
  const [end, setEnd] = useState(null); // { reason, answer, given }
  const [tLeft, setTLeft] = useState(10);
  const [shake, setShake] = useState(false);
  const inputRef = useRef(null);
  const level = Math.floor(score / 5);
  const opLabel = OPS.find((o) => o.id === op)?.label;

  useEffect(() => { setBest(readBest(`jx-lf-calc-best-${op}`)); }, [op]);

  const finish = (reason, given) => {
    const isBest = score > best;
    if (isBest) { writeBest(`jx-lf-calc-best-${op}`, score); setBest(score); }
    setNewBest(isBest);
    setEnd({ reason, answer: q?.answer, given, question: q });
    setShake(true);
    try { navigator.vibrate?.([10, 30, 10]); } catch {}
    setTimeout(() => { setShake(false); setPhase("done"); }, 320);
  };

  const begin = () => {
    setScore(0); setVal(""); setNewBest(false); setEnd(null);
    setQ(genQuestion(op, 0)); setTLeft(qSeconds(0)); setPhase("playing");
    setTimeout(() => inputRef.current?.focus(), 30);
  };
  const [count, startCountdown] = useCountdown(begin);
  const start = () => { setPhase("countdown"); startCountdown(); };

  // per-question timer (tenths of a second for a smooth bar)
  useEffect(() => {
    if (phase !== "playing" || shake) return undefined;
    if (tLeft <= 0) { finish("time"); return undefined; }
    const t = setTimeout(() => setTLeft((x) => Math.round((x - 0.1) * 10) / 10), 100);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, tLeft, shake]);

  const submit = (e) => {
    e?.preventDefault();
    if (phase !== "playing" || !q || val === "" || shake) return;
    if (Number(val) === q.answer) {
      const next = score + 1;
      setScore(next);
      setVal("");
      setQ(genQuestion(op, Math.floor(next / 5)));
      setTLeft(qSeconds(Math.floor(next / 5)));
      try { navigator.vibrate?.(8); } catch {}
    } else {
      finish("wrong", val);
    }
  };

  return (
    <GameCard tone="violet" title="Sums in your head" sub="Answer before time runs out. One mistake ends it." best={best}>
      <div className={lf.stage} data-shake={shake || undefined}>
        {phase === "idle" && (
          <div className={lf.intro}>
            <b>Pick what to practise</b>
            <div className={lf.ops} role="radiogroup" aria-label="Sums">
              {OPS.map((o) => (
                <button key={o.id} type="button" role="radio" aria-checked={op === o.id} onClick={() => setOp(o.id)}>
                  <span aria-hidden="true">{o.sym}</span>{o.label}
                </button>
              ))}
            </div>
            <p>They get harder after every 5 right answers.</p>
            <button type="button" className="st-btn" onClick={start}>Start</button>
          </div>
        )}

        {phase === "countdown" && count > 0 && <Countdown n={count} />}

        {phase === "playing" && q && (
          <>
            <div className={lf.hud}>
              <span><b>{score}</b> streak</span>
              <span>Level <b>{level + 1}</b></span>
              <span className={score > best && best > 0 ? lf.hudGood : undefined}>{score > best && best > 0 ? "New best pace" : <>Best <b>{best}</b></>}</span>
            </div>
            <div className={lf.timebar} data-low={tLeft <= 3 || undefined} aria-hidden="true"><i style={{ width: `${(tLeft / qSeconds(level)) * 100}%` }} /></div>
            <form onSubmit={submit} className={lf.mathPlay}>
              <div className={lf.question} aria-live="polite">{q.a} <em>{q.sym}</em> {q.b} <em>=</em> ?</div>
              <div className={lf.answerRow}>
                <input
                  ref={inputRef}
                  type="text"
                  inputMode="numeric"
                  pattern="-?[0-9]*"
                  autoComplete="off"
                  aria-label="Your answer"
                  placeholder="Answer"
                  value={val}
                  onChange={(e) => setVal(e.target.value.replace(/[^0-9-]/g, ""))}
                  className={lf.answerInput}
                />
                <button type="submit" className="st-btn" disabled={val === ""}>Enter</button>
              </div>
              <p>{Math.ceil(tLeft)}s left</p>
            </form>
          </>
        )}

        {phase === "done" && end && (
          <div className={lf.result}>
            {newBest && <span className={lf.newBest}>New best</span>}
            <b className={lf.resultBig}>{score} <small>in a row</small></b>
            <span className={lf.rating}>
              {end.reason === "time" ? "Out of time" : "Wrong answer"} on {end.question?.a} {end.question?.sym} {end.question?.b}
            </span>
            <div className={lf.resultStats}>
              {end.reason === "wrong" && <div><span>You answered</span><b className={lf.bad}>{end.given}</b></div>}
              <div><span>Correct answer</span><b>{end.answer}</b></div>
              <div><span>Best at {opLabel.toLowerCase()}</span><b>{best}</b></div>
            </div>
            <div className={lf.resultBtns}>
              <button type="button" className="st-btn" onClick={start}>Play again</button>
              <button type="button" className="st-link" onClick={() => setPhase("idle")}>Change the sums</button>
            </div>
          </div>
        )}
      </div>
    </GameCard>
  );
}

/* ---------- articles ---------- */
const TONES = ["gold", "plan", "violet", "peach", "win", "none"];
const toneOf = (cats, c) => (c === "All" ? "gold" : TONES[Math.max(0, cats.indexOf(c) - 1) % TONES.length]);

function Articles() {
  const posts = useMemo(
    () => getAllPosts().slice().sort((a, b) => new Date(b.date) - new Date(a.date)),
    [],
  );
  const cats = useMemo(() => ["All", ...[...new Set(posts.map((p) => p.category).filter(Boolean))]], [posts]);
  const [cat, setCat] = useState("All");
  const list = cat === "All" ? posts : posts.filter((p) => p.category === cat);
  const PAGE = 13; // shown up front, then more as you scroll
  const [visible, setVisible] = useState(PAGE);
  useEffect(() => setVisible(PAGE), [cat]);
  const sentinelRef = useRef(null);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => { if (entries[0].isIntersecting) setVisible((v) => Math.min(list.length, v + PAGE)); },
      { rootMargin: "200px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [list.length]);

  return (
    <section className={lf.section} aria-labelledby="lf-read">
      <div className={lf.top}>
        <h2 id="lf-read" className={da.title}>Articles</h2>
        <a href="/blogs" target="_blank" rel="noopener" className="st-link">Open the blog<span className="st-sr"> (new tab)</span></a>
      </div>

      <div className={lf.cats} role="group" aria-label="Topic">
        {cats.map((c) => <button key={c} type="button" data-tone={toneOf(cats, c)} aria-pressed={cat === c} onClick={() => setCat(c)}>{c}</button>)}
      </div>

      <ul className={lf.posts}>
        {list.slice(0, visible).map((p, i) => (
          <li key={p.slug} data-tone={toneOf(cats, p.category)} data-first={i === 0 || undefined}>
            <a href={`/blogs/${p.slug}`} target="_blank" rel="noopener">
              <span className={lf.tag}>{p.category}</span>
              <b>{p.title}</b>
              {i === 0 && <span className={lf.excerpt}>{p.excerpt}</span>}
              <small>{fmtDate(p.date)}, {p.minutes} min read</small>
            </a>
          </li>
        ))}
      </ul>

      {visible < list.length && <div ref={sentinelRef} className={lf.more} aria-live="polite">Loading more</div>}
    </section>
  );
}

/* ---------- page ---------- */
export default function ActivitiesPanel() {
  return (
    <div className={`st st-over ${da.root} ${lf.root}`}>
      <header>
        <h1>Learn</h1>
        <p>Clear your head with a short game, or read up before the next session.</p>
      </header>
      <div className={lf.games}>
        <ReflexGame />
        <CalcGame />
      </div>
      <Articles />
    </div>
  );
}
