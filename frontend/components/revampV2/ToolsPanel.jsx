"use client";

/* Calculators inside the app: the same maths as the public /tools pages. They
   start from the trader's own balance and results when there are enough. */

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import da from "@/components/app/Data.module.css";
import tl from "@/components/app/Tools.module.css";

const TOOLS = [
  { id: "position", label: "Position size", tone: "gold", q: "How much should I buy?", desc: "Size the trade so that hitting your stop only costs what you chose to risk." },
  { id: "pnl", label: "Profit or loss", tone: "plan", q: "What will this trade make?", desc: "What you keep after fees, and the return on the money you put in." },
  { id: "rmultiple", label: "R-multiple", tone: "violet", q: "How good was this trade?", desc: "The result measured against what you risked, so big and small trades compare fairly." },
  { id: "breakeven", label: "Break-even win rate", tone: "peach", q: "How often must I win?", desc: "How often you need to win, at your usual reward and risk, to stop losing money." },
  { id: "ror", label: "Risk of ruin", tone: "loss", q: "Could I blow the account?", desc: "Plays out thousands of runs of trades to see how often the account falls too far." },
];

const num = (v) => { const n = parseFloat(v); return Number.isNaN(n) ? 0 : n; };
const fmt = (n) => Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });
const cash = (sym, n, signed) => `${signed && n > 0 ? "+" : n < 0 ? "−" : ""}${sym}${fmt(Math.abs(n))}`;
const sign = (n) => (n > 0 ? "win" : n < 0 ? "loss" : "none");

/* ---------- shared parts ---------- */

function Field({ label, value, onChange, placeholder, pre, post, hint }) {
  const id = `tool-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <div className={tl.field}>
      <label htmlFor={id}>{label}</label>
      <div className={tl.input}>
        {pre && <span aria-hidden="true">{pre}</span>}
        <input id={id} inputMode="decimal" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} aria-describedby={hint ? `${id}-h` : undefined} />
        {post && <span aria-hidden="true">{post}</span>}
      </div>
      {hint && <small id={`${id}-h`}>{hint}</small>}
    </div>
  );
}

function Side({ dir, setDir }) {
  return (
    <div className={tl.field}>
      <span>Side</span>
      <div className={da.seg} role="group" aria-label="Side">
        <button type="button" aria-pressed={dir === "long"} onClick={() => setDir("long")}>Long</button>
        <button type="button" aria-pressed={dir === "short"} onClick={() => setDir("short")}>Short</button>
      </div>
    </div>
  );
}

/* the one number the tool is for, then what goes with it */
function Result({ label, value, sub, tone = "gold", stats = [], how = [], children }) {
  return (
    <div className={tl.result}>
      <div className={tl.answer} data-tone={tone}>
        <span>{label}</span>
        <b className="st-num" aria-live="polite">{value}</b>
        {sub && <p>{sub}</p>}
      </div>
      {children}
      <dl className={tl.stats}>
        {stats.filter(Boolean).map(([name, v, note, c]) => (
          <div key={name}><dt>{name}{note && <small>{note}</small>}</dt><dd className={`st-num ${c || ""}`}>{v}</dd></div>
        ))}
      </dl>
      <details className={tl.how}>
        <summary>How it is worked out <ChevronDown size={18} aria-hidden="true" /></summary>
        {how.map((l) => <p key={l}>{l}</p>)}
      </details>
    </div>
  );
}
const Wait = ({ children }) => <div className={tl.result}><p className={tl.wait}>{children}</p></div>;

/* stop, entry and target drawn to scale: risk on the left, reward on the right */
function Ladder({ entry, stop, target, exit, sym }) {
  const risk = Math.abs(entry - stop);
  const end = target || exit;
  if (!(entry > 0 && stop > 0 && risk > 0)) return null;
  const long = stop < entry;
  const move = end ? (end - entry) * (long ? 1 : -1) : 0;
  const lo = Math.min(-risk, move), hi = Math.max(move, risk * 0.5);
  const x = (v) => ((v - lo) / (hi - lo)) * 100;
  const times = Math.abs(move) / risk;
  return (
    <figure className={tl.ladder} aria-label={`Stop ${sym}${fmt(stop)}, entry ${sym}${fmt(entry)}${end ? `, ${target ? "target" : "exit"} ${sym}${fmt(end)}, ${fmt(times)} times the risk` : ""}`}>
      <div className={tl.rail} aria-hidden="true">
        <i data-tone="loss" style={{ left: `${x(-risk)}%`, width: `${x(0) - x(-risk)}%` }}><span>Risk</span></i>
        {move > 0 && <i data-tone="win" style={{ left: `${x(0)}%`, width: `${x(move) - x(0)}%` }}><span>{fmt(times)}× the risk</span></i>}
        <em style={{ left: `${x(0)}%` }} />
        {exit > 0 && <em data-exit="" style={{ left: `${x(move)}%` }} />}
      </div>
      <figcaption className="st-num" aria-hidden="true">
        <span>Stop <b>{sym}{fmt(stop)}</b></span>
        <span>Entry <b>{sym}{fmt(entry)}</b></span>
        <span>{end ? <>{target ? "Target" : "Exit"} <b>{sym}{fmt(end)}</b></> : "Add a target"}</span>
      </figcaption>
    </figure>
  );
}

/* ---------- calculators ---------- */

function PositionSize({ sym, own }) {
  const [account, setAccount] = useState(own.balance > 0 ? String(Math.round(own.balance)) : "10000");
  const [riskPct, setRiskPct] = useState("1");
  const [entry, setEntry] = useState("100");
  const [stop, setStop] = useState("98");
  const [target, setTarget] = useState("106");
  const [acc, rp, en, st, tg] = [account, riskPct, entry, stop, target].map(num);
  const risk = (acc * rp) / 100, per = Math.abs(en - st);
  const raw = per > 0 ? risk / per : 0;
  // small sizes (crypto, lots) need decimals; round down so the risk is never passed
  const step = raw >= 100 ? 1 : raw >= 1 ? 100 : 10000;
  const qty = Math.floor(raw * step + 1e-9) / step;
  const long = !(st > en);
  const good = tg > 0 && (long ? tg > en : tg < en);
  return (
    <>
      <div className={tl.inputs}>
        <Field label="Account size" pre={sym} value={account} onChange={setAccount} hint={own.balance > 0 ? "Your journal's balance" : undefined} />
        <Field label="Risk per trade" post="%" value={riskPct} onChange={setRiskPct} hint={risk > 0 ? `${sym}${fmt(risk)} at stake` : undefined} />
        <Field label="Entry price" pre={sym} value={entry} onChange={setEntry} />
        <Field label="Stop loss" pre={sym} value={stop} onChange={setStop} />
        <Field label="Target" pre={sym} value={target} onChange={setTarget} placeholder="Optional" hint={tg > 0 && !good ? `Should be ${long ? "above" : "below"} the entry` : undefined} />
      </div>
      {per > 0 && en > 0 && st > 0 ? (
        <Result
          label={long ? "Buy" : "Sell short"} value={`${qty.toLocaleString(undefined, { maximumFractionDigits: 4 })} units`} sub={`Worth ${sym}${fmt(qty * en)}`}
          stats={[
            ["If the stop is hit", cash(sym, -qty * per), null, "down"],
            good && ["If the target is hit", cash(sym, qty * Math.abs(tg - en), true), null, "up"],
            acc > 0 && qty * en > acc && ["Leverage needed", `${fmt((qty * en) / acc)}×`, "Costs more than the account holds"],
          ]}
          how={[
            `Money at risk: ${sym}${fmt(acc)} × ${fmt(rp)}% = ${sym}${fmt(risk)}`,
            `Risk on one unit: entry to stop = ${sym}${fmt(per)}`,
            `Size: ${sym}${fmt(risk)} ÷ ${sym}${fmt(per)}, rounded down`,
          ]}
        >
          <Ladder entry={en} stop={st} target={good ? tg : 0} sym={sym} />
        </Result>
      ) : <Wait>Enter an entry and a stop at different prices.</Wait>}
    </>
  );
}

function RMultiple({ sym }) {
  const [entry, setEntry] = useState("100");
  const [stop, setStop] = useState("98");
  const [exit, setExit] = useState("106");
  const [en, st, ex] = [entry, stop, exit].map(num);
  const long = !(st > en); // a stop above the entry can only be a short
  const risk = Math.abs(en - st), pnl = (ex - en) * (long ? 1 : -1);
  const R = risk > 0 ? pnl / risk : 0;
  const verdict = R >= 2 ? "Paid well for the risk" : R >= 1 ? "Paid for the risk" : R > 0 ? "A small win" : R === 0 ? "Break-even" : R >= -1 ? "A loss you had planned for" : "Lost more than you planned";
  return (
    <>
      <div className={tl.inputs}>
        <Field label="Entry price" pre={sym} value={entry} onChange={setEntry} />
        <Field label="Planned stop" pre={sym} value={stop} onChange={setStop} hint={risk > 0 ? `Read as a ${long ? "long" : "short"} trade` : undefined} />
        <Field label="Exit price" pre={sym} value={exit} onChange={setExit} />
      </div>
      {risk > 0 && en > 0 && st > 0 && ex > 0 ? (
        <Result
          label="This trade made" value={`${R > 0 ? "+" : R < 0 ? "−" : ""}${fmt(Math.abs(R))}R`} sub={verdict} tone={sign(R)}
          stats={[["Risk on one unit", `${sym}${fmt(risk)}`, "This is 1R"], ["Result on one unit", cash(sym, pnl, true), null, R > 0 ? "up" : R < 0 ? "down" : ""]]}
          how={[`1R is entry to stop: ${sym}${fmt(risk)}`, `Result ÷ risk: ${cash(sym, pnl)} ÷ ${sym}${fmt(risk)} = ${fmt(R)}R`]}
        >
          <Ladder entry={en} stop={st} exit={ex} sym={sym} />
        </Result>
      ) : <Wait>Enter an entry, a stop at a different price, and an exit.</Wait>}
    </>
  );
}

function Pnl({ sym }) {
  const [dir, setDir] = useState("long");
  const [entry, setEntry] = useState("100");
  const [exit, setExit] = useState("106");
  const [qty, setQty] = useState("100");
  const [fees, setFees] = useState("");
  const [en, ex, q, fee] = [entry, exit, qty, fees].map(num);
  const gross = (ex - en) * (dir === "long" ? 1 : -1) * q, net = gross - fee, cost = en * q;
  const pct = cost > 0 ? (net / cost) * 100 : 0;
  return (
    <>
      <div className={tl.inputs}>
        <Field label="Entry price" pre={sym} value={entry} onChange={setEntry} />
        <Side dir={dir} setDir={setDir} />
        <Field label="Exit price" pre={sym} value={exit} onChange={setExit} />
        <Field label="Size" post="units" value={qty} onChange={setQty} />
        <Field label="Fees" pre={sym} value={fees} onChange={setFees} placeholder="Optional" />
      </div>
      {q > 0 && en > 0 && ex > 0 ? (
        <Result
          label={net < 0 ? "You lose" : "You keep"} value={cash(sym, net, true)} sub={`${pct > 0 ? "+" : pct < 0 ? "−" : ""}${fmt(Math.abs(pct))}% on ${sym}${fmt(cost)}`} tone={sign(net)}
          stats={[["Before fees", cash(sym, gross, true), null, gross > 0 ? "up" : gross < 0 ? "down" : ""], fee > 0 && ["Fees", cash(sym, -fee)], ["Money used", `${sym}${fmt(cost)}`]]}
          how={[`Before fees: price change × size = ${cash(sym, gross)}`, `After fees: ${cash(sym, net)}`, `Return: ${cash(sym, net)} ÷ ${sym}${fmt(cost)} = ${fmt(pct)}%`]}
        />
      ) : <Wait>Enter an entry, an exit and a size.</Wait>}
    </>
  );
}

function Breakeven({ own }) {
  const [rr, setRr] = useState(own.payoff ? own.payoff.toFixed(2) : "2");
  const [winRate, setWinRate] = useState(own.winRate !== null ? own.winRate.toFixed(0) : "45");
  const R = Math.max(0, num(rr)), wr = Math.min(100, Math.max(0, num(winRate)));
  const need = (1 / (1 + R)) * 100;
  const exp = (wr / 100) * R - (1 - wr / 100), ok = wr > need;
  return (
    <>
      <div className={tl.inputs}>
        <Field label="Average win for each 1 you lose" value={rr} onChange={setRr} hint={own.payoff ? `From your ${own.n} trades` : "Average win ÷ average loss"} />
        <Field label="Your win rate" post="%" value={winRate} onChange={setWinRate} hint={own.winRate !== null ? `From your ${own.n} trades` : undefined} />
      </div>
      {R > 0 ? (
        <Result
          label="You need to win" value={`${fmt(need)}%`} sub={ok ? `You are ${fmt(wr - need)} points above that.` : `You are ${fmt(need - wr)} points short of that.`} tone={ok ? "win" : "loss"}
          stats={[["What you make on average", `${exp > 0 ? "+" : exp < 0 ? "−" : ""}${fmt(Math.abs(exp))}R`, "A trade, in units of risk", exp > 0 ? "up" : exp < 0 ? "down" : ""]]}
          how={[`Break-even: 1 ÷ (1 + ${fmt(R)}) = ${fmt(need)}%`, `Average: ${fmt(wr)}% × ${fmt(R)} − ${fmt(100 - wr)}% = ${fmt(exp)}R`]}
        >
          <figure className={tl.gauge} aria-label={`You need ${fmt(need)}%, you win ${fmt(wr)}%`}>
            <div aria-hidden="true"><i style={{ width: `${wr}%` }} data-tone={ok ? "win" : "loss"} /><em style={{ left: `${need}%` }} /></div>
            <figcaption aria-hidden="true"><span>You win <b>{fmt(wr)}%</b></span><span>Line: break-even <b>{fmt(need)}%</b></span></figcaption>
          </figure>
        </Result>
      ) : <Wait>Enter an average win above 0.</Wait>}
    </>
  );
}

function seeded(s) { return () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const RUNS = 5000;

function RiskOfRuin({ own }) {
  const [winRate, setWinRate] = useState(own.winRate !== null ? own.winRate.toFixed(0) : "45");
  const [payoff, setPayoff] = useState(own.payoff ? own.payoff.toFixed(2) : "2");
  const [riskPct, setRiskPct] = useState("2");
  const [dd, setDd] = useState("50");
  const [trades, setTrades] = useState("200");
  const w = Math.min(100, Math.max(0, num(winRate))), pay = Math.max(0, num(payoff));
  const risk = Math.min(100, Math.max(0.01, num(riskPct))), drop = Math.min(99, Math.max(1, num(dd))), n = Math.min(2000, Math.max(1, Math.round(num(trades))));
  const ror = useMemo(() => {
    const p = w / 100, r = risk / 100, floor = 1 - drop / 100;
    const rand = seeded(Math.round((w * 7 + pay * 13 + risk * 31 + drop * 17 + n) * 1000));
    let ruined = 0;
    for (let i = 0; i < RUNS; i++) {
      let eq = 1;
      for (let t = 0; t < n; t++) {
        eq += rand() < p ? eq * r * pay : -eq * r;
        if (eq <= floor) { ruined += 1; break; }
      }
    }
    return (ruined / RUNS) * 100;
  }, [w, pay, risk, drop, n]);
  const exp = (w / 100) * pay - (1 - w / 100);
  return (
    <>
      <div className={tl.inputs}>
        <Field label="Win rate" post="%" value={winRate} onChange={setWinRate} hint={own.winRate !== null ? `From your ${own.n} trades` : undefined} />
        <Field label="Average win for each 1 lost" value={payoff} onChange={setPayoff} hint={own.payoff ? `From your ${own.n} trades` : undefined} />
        <Field label="Risk per trade" post="%" value={riskPct} onChange={setRiskPct} />
        <Field label="Too far down is" post="%" value={dd} onChange={setDd} />
        <Field label="Over" post="trades" value={trades} onChange={setTrades} hint={num(trades) > 2000 ? "Uses 2,000 at most" : undefined} />
      </div>
      <Result
        label={`Chance of falling ${fmt(drop)}%`} value={`${ror.toFixed(1)}%`} tone={ror < 5 ? "win" : ror < 25 ? "gold" : "loss"}
        sub={exp < 0 ? "These numbers lose money over time, whatever the size." : ror < 5 ? "Low. The account should survive bad runs." : ror < 25 ? "Worth lowering. Try a smaller risk per trade." : "High. Risk less on each trade."}
        stats={[["What you make on average", `${exp > 0 ? "+" : exp < 0 ? "−" : ""}${Math.abs(exp).toFixed(2)}R`, "A trade, in units of risk", exp > 0 ? "up" : exp < 0 ? "down" : ""]]}
        how={[
          `Plays ${RUNS.toLocaleString()} runs of ${n} trades, risking ${fmt(risk)}% of what is left each time`,
          `A win pays ${fmt(pay)} times the risk and happens ${fmt(w)}% of the time`,
          `Counts the runs that ever fell ${fmt(drop)}% below the start`,
        ]}
      />
    </>
  );
}

const SCREENS = { position: PositionSize, pnl: Pnl, rmultiple: RMultiple, breakeven: Breakeven, ror: RiskOfRuin };

export default function ToolsPanel({ currencySymbol = "$", trades = [], balance = 0 }) {
  const [tab, setTab] = useState("position");
  useEffect(() => {
    try { const saved = localStorage.getItem("jx-tools-tab"); if (SCREENS[saved]) setTab(saved); } catch {}
  }, []);
  const pick = (id) => { setTab(id); try { localStorage.setItem("jx-tools-tab", id); } catch {} };

  // on a phone the list scrolls sideways: keep the open tool in sight
  const nav = useRef(null);
  useEffect(() => {
    const on = nav.current?.querySelector("[aria-current]");
    if (on) nav.current.scrollLeft = on.offsetLeft - nav.current.offsetLeft - 16;
  }, [tab]);

  // fewer than ten results say little, so the examples stay
  const own = useMemo(() => {
    const pnl = trades.map((t) => Number(t.pnl) || 0).filter(Boolean);
    const wins = pnl.filter((v) => v > 0), losses = pnl.filter((v) => v < 0);
    const avg = (l) => l.reduce((a, v) => a + Math.abs(v), 0) / l.length;
    const enough = pnl.length >= 10;
    return { n: pnl.length, balance, winRate: enough ? (wins.length / pnl.length) * 100 : null, payoff: enough && wins.length && losses.length ? avg(wins) / avg(losses) : 0 };
  }, [trades, balance]);

  const cur = TOOLS.find((t) => t.id === tab);
  const Screen = SCREENS[tab];
  return (
    <div className={`st st-over ${da.root} ${tl.root}`}>
      <header>
        <h1>Calculators</h1>
        <p>Check a trade before you take it. Answers change as you type.</p>
      </header>
      <div className={tl.layout}>
        <nav ref={nav} className={tl.nav} aria-label="Calculators">
          {TOOLS.map((t) => (
            <button key={t.id} type="button" data-tone={t.tone} aria-current={tab === t.id ? "page" : undefined} onClick={() => pick(t.id)}>
              <b>{t.label}</b><span>{t.q}</span>
            </button>
          ))}
        </nav>
        <section className={da.card} aria-labelledby="tool-title">
          <div>
            <h2 id="tool-title" className={da.title}>{cur.q}</h2>
            <p>{cur.desc}</p>
          </div>
          <div className={tl.work}><Screen key={`${tab}-${own.n}`} sym={currencySymbol} own={own} /></div>
        </section>
      </div>
    </div>
  );
}
