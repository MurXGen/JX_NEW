"use client";

/* Overview, first tab. In order: four numbers, the balance and the result per
   day, what to change, today's page to add a trade, the latest trades. */

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ArrowUpRight, ChevronDown, ChevronRight } from "lucide-react";
import { quickLogTrade } from "@/components/authFlow/quickLogTrade";
import { cleanNumber } from "@/components/authFlow/JournalParts";
import { readRecentSymbols } from "@/utils/recentSymbols";
import { bySymbol, tradeTime } from "./analytics";
import { ago, dayMonth, symbolTone, tone } from "./overviewParts";
import s from "./OverviewSummary.module.css";

/* ---------------- four numbers, each with a picture ---------------- */
/* win rate against the rate this trader's own win and loss sizes need */
function Ring({ pct, need }) {
  const at = need == null ? null : (need / 100) * 2 * Math.PI - Math.PI / 2;
  return (
    <svg className={s.ring} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="26" pathLength="100" />
      {pct > 0 && <circle data-fill="" cx="32" cy="32" r="26" pathLength="100" strokeDasharray={`${pct} 100`} transform="rotate(-90 32 32)" />}
      {at != null && [1, 0].map((under) => <line key={under} data-under={under || undefined} x1={32 + 18 * Math.cos(at)} y1={32 + 18 * Math.sin(at)} x2={32 + 34 * Math.cos(at)} y2={32 + 34 * Math.sin(at)} />)}
    </svg>
  );
}

export function Facts({ sum, eq, money }) {
  const pf = sum.profitFactor;
  const made = sum.avgWin * sum.wins;
  const lost = sum.avgLoss * sum.losses;
  const size = Math.max(sum.avgWin, sum.avgLoss, 1);
  const need = sum.wins && sum.losses ? (sum.avgLoss / (sum.avgWin + sum.avgLoss)) * 100 : null;
  const under = Math.max(0, eq.peak - eq.end);
  const back = eq.maxDD ? Math.min(100, Math.max(0, (1 - under / eq.maxDD) * 100)) : 100;
  return (
    <dl className={s.facts} aria-label="Key numbers">
      <div data-tone="gold" data-ring="">
        <dt>Win rate</dt>
        <dd>{Math.round(sum.winRate)}%</dd>
        <dd>{need == null ? `${sum.wins} won, ${sum.losses} lost` : `You need ${Math.ceil(need)}% to break even`}</dd>
        <dd><Ring pct={sum.winRate} need={need} /></dd>
      </div>
      <div data-tone="plan">
        <dt>Average trade</dt>
        <dd>{money.full(sum.expectancy, true)}</dd>
        <dd className={s.pairBars}>
          <span>Win <i><u data-up="" style={{ width: `${(sum.avgWin / size) * 100}%` }} /></i> <b>{money.short(sum.avgWin)}</b></span>
          <span>Loss <i><u style={{ width: `${(sum.avgLoss / size) * 100}%` }} /></i> <b>{money.short(sum.avgLoss)}</b></span>
        </dd>
      </div>
      <div data-tone={pf >= 1 ? "win" : "loss"}>
        <dt>Profit factor</dt>
        <dd>{Number.isFinite(pf) ? pf.toFixed(2) : "No losses"}</dd>
        <dd>
          <span className={s.split} aria-hidden="true">{made > 0 && <u data-up="" style={{ flexGrow: made }} />}{lost > 0 && <u style={{ flexGrow: lost }} />}</span>
          <span className={s.ends}><span>Made {money.short(made)}</span><span>Lost {money.short(lost)}</span></span>
        </dd>
      </div>
      <div data-tone={under > 0.005 ? "loss" : "win"}>
        <dt>Biggest drop</dt>
        <dd>{eq.maxDD ? money.full(-eq.maxDD) : "None"}</dd>
        <dd>
          <span className={s.split} data-meter="" aria-hidden="true"><u style={{ width: `${back}%` }} /></span>
          {under > 0.005 ? `${money.short(under)} to get back to your best` : "You are at your highest balance"}
        </dd>
      </div>
    </dl>
  );
}

/* ---------------- result per day, or per week over a long period ---------------- */
export function Results({ trades, money }) {
  const [at, setAt] = useState(null);
  const { bars, weekly } = useMemo(() => {
    const group = (wk) => {
      const m = new Map();
      trades.forEach((t) => {
        const d = new Date(tradeTime(t));
        d.setHours(0, 0, 0, 0);
        if (wk) d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
        const g = m.get(d.getTime()) || { t: d.getTime(), net: 0, n: 0 };
        g.net += Number(t.pnl) || 0;
        g.n += 1;
        m.set(g.t, g);
      });
      return [...m.values()];
    };
    const days = group(false);
    return days.length > 31 ? { bars: group(true).slice(-26), weekly: true } : { bars: days, weekly: false };
  }, [trades]);
  const up = Math.max(0, ...bars.map((b) => b.net));
  const down = Math.max(0, ...bars.map((b) => -b.net));
  const span = up + down || 1;
  const won = bars.filter((b) => b.net > 0).length;
  const unit = weekly ? "week" : "day";
  const b = at != null ? bars[at] : null;
  const name = (x) => (weekly ? `Week of ${dayMonth(x.t)}` : dayMonth(x.t));
  const move = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    setAt(Math.max(0, Math.min(bars.length - 1, Math.floor(((e.clientX - r.left) / r.width) * bars.length))));
  };
  const key = (e) => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!d) return;
    e.preventDefault();
    setAt(Math.max(0, Math.min(bars.length - 1, (at ?? bars.length) + d)));
  };
  return (
    <section className={s.card} aria-labelledby="res-title">
      <div className={s.head}>
        <h2 id="res-title">{weekly ? "Week by week" : "Day by day"}</h2>
        <p>Best {money.short(Math.max(...bars.map((x) => x.net)), true)}, worst {money.short(Math.min(...bars.map((x) => x.net)), true)}</p>
      </div>
      <p className={s.balance}>
        {b ? <b className={tone(b.net)}>{money.full(b.net, true)}</b> : `${won} of ${bars.length}`}
        <span aria-live="polite">{b ? `${name(b)}, ${b.n} trade${b.n === 1 ? "" : "s"}` : `${unit}s ended in profit`}</span>
      </p>
      <div className={s.columns} tabIndex={0} role="img" onPointerMove={move} onPointerDown={move} onPointerLeave={() => setAt(null)} onBlur={() => setAt(null)} onKeyDown={key}
        aria-label={`${won} of ${bars.length} ${unit}s ended in profit. Use the arrow keys to read each one.`}>
        {bars.map((x, i) => (
          <span key={x.t} data-dim={(at != null && at !== i) || undefined}>
            <u data-up={x.net >= 0 ? "" : undefined} style={x.net >= 0 ? { bottom: `${(down / span) * 100}%`, height: `${(x.net / span) * 100}%` } : { top: `${(up / span) * 100}%`, height: `${(-x.net / span) * 100}%` }} />
          </span>
        ))}
        <hr style={{ top: `${(up / span) * 100}%` }} />
      </div>
      <p className={s.axis} aria-hidden="true"><span>{dayMonth(bars[0].t)}</span>{bars.length > 1 && <span>{dayMonth(bars[bars.length - 1].t)}</span>}</p>
    </section>
  );
}

/* ---------------- one trade, as a row that opens it ---------------- */
function TradeRow({ t, money, onOpen }) {
  const pnl = Number(t.pnl) || 0;
  return (
    <li>
      <button type="button" className={s.trade} onClick={() => onOpen?.(t)}>
        <span><b>{t.symbol || "No symbol"}</b><small>{(t.direction || "").toLowerCase() === "short" ? "Short" : "Long"}, {ago(tradeTime(t))}</small></span>
        <span className={`st-num ${tone(pnl)}`}>{money.full(pnl, true)}</span>
        <ChevronRight size={18} aria-hidden="true" />
      </button>
    </li>
  );
}

/* ---------------- what to change ---------------- */
const KIND = { keep: ["Keep", "win", "made"], cut: ["Stop", "loss", "lost"], fix: ["Fix", "plan", "estimated cost"] };

function Insight({ it, trades, money, onOpen }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const [word, color, note] = KIND[it.kind] || KIND.fix;
  const mine = useMemo(() => (it.of ? trades.filter(it.of).sort((a, b) => Math.abs(Number(b.pnl)) - Math.abs(Number(a.pnl))) : []), [it, trades]);
  const amount = it.amount ?? it.impact;
  return (
    <li className={s.insight}>
      <span className={s.kind} data-tone={color}>{word}</span>
      <div>
        <h3>{it.title}</h3>
        <p>{it.detail}</p>
        {mine.length > 0 && (
          <button type="button" className={s.more} aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
            {open ? "Hide" : "See"} the {mine.length === 1 ? "trade" : `${mine.length} trades`} <ChevronDown size={17} aria-hidden="true" />
          </button>
        )}
      </div>
      {amount > 0 && <p className={s.amount}><b className={it.kind === "keep" ? "up" : it.kind === "cut" ? "down" : undefined}>{money.short(amount)}</b>{note}</p>}
      {open && (
        <ul id={id} className={s.behind}>
          {mine.slice(0, 5).map((t) => <TradeRow key={t._id} t={t} money={money} onOpen={onOpen} />)}
          {mine.length > 5 && <li className={s.rest}>The 5 largest of {mine.length}.</li>}
        </ul>
      )}
    </li>
  );
}

export function Insights({ items, trades, money, from, onOpen }) {
  const [all, setAll] = useState(false);
  return (
    <section className={s.card} aria-labelledby="ins-title">
      <div className={s.head}>
        <h2 id="ins-title">What to change next</h2>
        <p>{items.length ? `From ${from}, largest amount first.` : null}</p>
      </div>
      {items.length ? (
        <>
          <ul>{items.slice(0, all ? undefined : 3).map((it) => <Insight key={it.id} it={it} trades={trades} money={money} onOpen={onOpen} />)}</ul>
          {items.length > 3 && <button type="button" className={`${s.more} ${s.rest}`} aria-expanded={all} onClick={() => setAll(!all)}>{all ? "Show the top 3" : `Show ${items.length - 3} more`} <ChevronDown size={17} aria-hidden="true" /></button>}
        </>
      ) : (
        <p className={s.none}>
          {trades.length < 3 ? `Log ${3 - trades.length} more trade${trades.length === 2 ? "" : "s"} and this shows what makes you money and what costs you.` : "Nothing stands out yet. Patterns show here once a symbol, day or side repeats."}
        </p>
      )}
    </section>
  );
}

/* ---------------- today's page: add a trade in one line ---------------- */
const COMMON = ["XAUUSD", "BTCUSDT", "EURUSD", "NAS100"];

function Pair({ label, value, onChange, options }) {
  return (
    <div className={s.pair} role="group" aria-label={label}>
      {options.map(([v, l, t]) => <button key={v} type="button" data-tone={t} aria-pressed={value === v} onClick={() => onChange(v)}>{l}</button>)}
    </div>
  );
}

export function Today({ trades, sample, accountId, symbol: unit, money, onSaved, onLimit, onNoJournal, onFull }) {
  const [symbol, setSymbol] = useState("");
  const [side, setSide] = useState("long");
  const [won, setWon] = useState("won");
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState(null); // { field, text, limit }
  const [recent, setRecent] = useState([]);
  const form = useRef(null);
  useEffect(() => { setRecent(readRecentSymbols()); }, [trades]);

  const picks = useMemo(() => {
    const own = sample ? [] : bySymbol(trades).sort((a, b) => b.count - a.count).map((g) => g.key);
    return [...new Set([...recent.slice(0, 2), ...own, ...COMMON])].slice(0, 4);
  }, [recent, trades, sample]);

  const today = useMemo(() => {
    const day = new Date().toDateString();
    return sample ? [] : trades.filter((t) => new Date(tradeTime(t)).toDateString() === day);
  }, [trades, sample]);
  const net = today.reduce((a, t) => a + (Number(t.pnl) || 0), 0);

  const fail = (field, text, limit) => { setBad({ field, text, limit }); if (field) form.current?.elements[field]?.focus(); };
  const save = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (!accountId) { onNoJournal?.(); return; }
    if (!symbol.trim()) { fail("symbol", "Which symbol did you trade?"); return; }
    if (!(Number(amount) > 0)) { fail("amount", `Enter how much you ${won}.`); return; }
    setBad(null);
    setBusy(true);
    try {
      const trade = await quickLogTrade({ accountId, symbol, direction: side, pnl: won === "won" ? Number(amount) : -Number(amount) });
      setAmount("");
      setSymbol("");
      onSaved?.(trade);
    } catch (err) {
      fail(null, err.message, err.code === "LIMIT");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={s.today} aria-labelledby="today-title">
      <div className={s.page}>
        <div className={s.todayHead}>
          <h2 id="today-title">Today</h2>
          <p>{today.length ? <>{today.length} trade{today.length === 1 ? "" : "s"}, <b className={`st-num ${tone(net)}`}>{money.full(net, true)}</b></> : "Nothing logged yet"}</p>
        </div>
        <form ref={form} onSubmit={save} noValidate>
          <label htmlFor="qa-symbol">Symbol</label>
          <input id="qa-symbol" name="symbol" value={symbol} maxLength={20} placeholder="XAUUSD" autoComplete="off" autoCapitalize="characters" spellCheck={false}
            aria-invalid={bad?.field === "symbol" || undefined} aria-describedby={bad ? "qa-bad" : undefined} onChange={(e) => setSymbol(e.target.value.toUpperCase())} />
          <div className={s.picks} role="group" aria-label="Your symbols">
            {picks.map((p) => <button key={p} type="button" data-tone={symbolTone(p)} aria-pressed={symbol === p} onClick={() => { setSymbol(p); form.current?.elements.amount?.focus(); }}>{p}</button>)}
          </div>
          <div className={s.two}>
            <Pair label="Side" value={side} onChange={setSide} options={[["long", "Long", "plan"], ["short", "Short", "plan"]]} />
            <Pair label="Result" value={won} onChange={setWon} options={[["won", "Won", "win"], ["lost", "Lost", "loss"]]} />
          </div>
          <label htmlFor="qa-amount">{won === "won" ? "Profit" : "Loss"} after fees</label>
          <div className={s.sum}>
            <i aria-hidden="true">{unit}</i>
            <input id="qa-amount" name="amount" style={{ paddingLeft: 20 + unit.length * 12 }} value={amount} inputMode="decimal" placeholder="0.00" autoComplete="off"
              aria-invalid={bad?.field === "amount" || undefined} aria-describedby={bad ? "qa-bad" : undefined} onChange={(e) => setAmount(cleanNumber(e.target.value))} />
            <button type="submit" className={s.save} disabled={busy}>{busy ? "Saving…" : "Save trade"}</button>
          </div>
          <div aria-live="polite">
            {bad && <p id="qa-bad" className={s.bad}>{bad.text} {bad.limit && <button type="button" className="st-link" onClick={() => onLimit?.(bad.text)}>See Pro</button>}</p>}
          </div>
        </form>
        <button type="button" className={s.more} onClick={onFull}>Add entry, exit, chart or notes <ArrowUpRight size={17} aria-hidden="true" /></button>
      </div>
    </section>
  );
}

/* ---------------- balance ---------------- */
export function Balance({ eq, start, money }) {
  const wrap = useRef(null);
  const [at, setAt] = useState(null);
  const pts = eq.points;
  const W = 1000;
  const H = 220;
  const vals = pts.map((p) => p.v);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const pad = (max - min) * 0.12 || Math.max(1, Math.abs(max) * 0.05);
  const x = (i) => (pts.length < 2 ? 0 : (i / (pts.length - 1)) * W);
  const y = (v) => H - ((v - (min - pad)) / (max - min + 2 * pad)) * H;
  const line = pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p.v).toFixed(1)}`).join(" ");
  const color = eq.end >= start ? "var(--up-mark)" : "var(--down-mark)";
  const p = at != null ? pts[at] : null;
  const pct = at != null ? (at / Math.max(1, pts.length - 1)) * 100 : 0;
  const move = (e) => {
    const r = wrap.current?.getBoundingClientRect();
    if (r && pts.length > 1) setAt(Math.max(0, Math.min(pts.length - 1, Math.round(((e.clientX - r.left) / r.width) * (pts.length - 1)))));
  };
  const key = (e) => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!d) return;
    e.preventDefault();
    setAt(Math.max(0, Math.min(pts.length - 1, (at ?? pts.length) + d)));
  };
  return (
    <section className={s.card} aria-labelledby="eq-title">
      <div className={s.head}>
        <h2 id="eq-title">Balance</h2>
        <p>Highest {money.full(eq.peak)}</p>
      </div>
      <p className={s.balance}>{money.full(p ? p.v : eq.end)} <span aria-live="polite">{p?.trade ? <>{dayMonth(p.t)}, {p.trade.symbol} <b className={tone(Number(p.trade.pnl))}>{money.full(p.trade.pnl, true)}</b></> : p ? "Start" : "Now"}</span></p>
      <div ref={wrap} className={s.chart} tabIndex={0} role="img" onPointerMove={move} onPointerDown={move} onPointerLeave={() => setAt(null)} onKeyDown={key} onBlur={() => setAt(null)}
        aria-label={`Balance went from ${money.full(start)} to ${money.full(eq.end)}. Use the arrow keys to read each trade.`}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
          <path d={`${line} L ${W} ${H} L 0 ${H} Z`} fill={color} opacity="0.12" />
          <line x1="0" x2={W} y1={y(start)} y2={y(start)} stroke="var(--line-2)" strokeDasharray="4 6" vectorEffect="non-scaling-stroke" />
          <path d={line} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
        {p && <><i style={{ left: `${pct}%` }} /><em style={{ left: `${pct}%`, top: `${(y(p.v) / H) * 100}%`, background: color }} /></>}
      </div>
      <p className={s.axis} aria-hidden="true"><span>{pts[1] ? dayMonth(pts[1].t) : ""}</span><span>{dayMonth(pts[pts.length - 1].t)}</span></p>
    </section>
  );
}

/* ---------------- latest trades ---------------- */
export function Recent({ trades, money, onOpen, onAll }) {
  const rows = [...trades].sort((a, b) => tradeTime(b) - tradeTime(a)).slice(0, 6);
  return (
    <section className={s.card} aria-labelledby="rec-title">
      <div className={s.head}>
        <h2 id="rec-title">Latest trades</h2>
        {onAll && <button type="button" className="st-link" onClick={onAll}>All trades</button>}
      </div>
      <ul className={s.recent}>{rows.map((t) => <TradeRow key={t._id} t={t} money={money} onOpen={onOpen} />)}</ul>
    </section>
  );
}
