"use client";

/* The public, read-only page behind a shared link: /view-trades?data=<base64>.
   Everything on it comes from the link itself. */

import { useEffect, useMemo, useState } from "react";
import Head from "next/head";
import { ChevronLeft, ChevronRight } from "lucide-react";
import FullPageLoader from "@/components/ui/FullPageLoader";
import { siteFonts } from "@/components/site/fonts";
import { symbolTone, tone, useMoney } from "@/components/app/overviewParts";
import sv from "@/components/app/SharedView.module.css";

const SYMBOLS = ["$", "₹", "€", "£", "¥", "₮"]; // what a link may ask for; older links have none
const JOIN = "https://journalx.app/register";
const num = (v) => Number(v) || 0;
const price = (v) => num(v).toLocaleString(undefined, { maximumFractionDigits: 6 });
const day = (d) => new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
const many = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

function Curve({ trades, money }) {
  let sum = 0;
  const pts = [0, ...[...trades].reverse().map((t) => (sum += num(t.pnl)))];
  const lo = Math.min(...pts), hi = Math.max(...pts);
  const x = (i) => (i / (pts.length - 1)) * 800;
  const y = (v) => 8 + (1 - (v - lo) / (hi - lo || 1)) * 204;
  const d = pts.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join("");
  return (
    <svg className={sv.curve} data-tone={sum < 0 ? "loss" : "win"} viewBox="0 0 800 220" preserveAspectRatio="none" role="img" aria-label={`Running result, ending at ${money.full(sum, true)}. Highest ${money.full(hi, true)}, lowest ${money.full(lo, true)}.`}>
      <path className={sv.fill} d={`${d}L800 ${y(0)}L0 ${y(0)}Z`} />
      <line x1="0" x2="800" y1={y(0)} y2={y(0)} />
      <path d={d} />
    </svg>
  );
}

function Symbols({ trades, money }) {
  const rows = useMemo(() => {
    const m = new Map();
    trades.forEach((t) => {
      const k = t.symbol || "No symbol";
      const e = m.get(k) || { net: 0, n: 0, w: 0 };
      e.net += num(t.pnl); e.n += 1; e.w += num(t.pnl) > 0 ? 1 : 0;
      m.set(k, e);
    });
    return [...m.entries()].sort((a, b) => b[1].net - a[1].net).slice(0, 6);
  }, [trades]);
  const max = Math.max(1, ...rows.map(([, e]) => Math.abs(e.net)));
  return (
    <ul className={sv.bars}>
      {rows.map(([k, e]) => (
        <li key={k}>
          <b>{k}</b><b className={`st-num ${tone(e.net)}`}>{money.short(e.net, true)}</b>
          <i aria-hidden="true"><i data-down={e.net < 0 || undefined} style={{ width: `${(Math.abs(e.net) / max) * 100}%` }} /></i>
          <span>{many(e.n, "trade")}, {Math.round((e.w / e.n) * 100)}% won</span>
        </li>
      ))}
    </ul>
  );
}

function Calendar({ trades, money }) {
  const months = useMemo(() => [...new Set(trades.map((t) => { const d = new Date(t.closeTime); return d.getFullYear() * 12 + d.getMonth(); }))].sort((a, b) => a - b), [trades]);
  const [at, setAt] = useState(months.length - 1);
  const key = months[at];
  const year = Math.floor(key / 12), month = key % 12;
  const byDay = useMemo(() => {
    const m = {};
    trades.forEach((t) => {
      const d = new Date(t.closeTime);
      if (d.getFullYear() !== year || d.getMonth() !== month) return;
      const e = (m[d.getDate()] ||= { net: 0, n: 0 });
      e.net += num(t.pnl); e.n += 1;
    });
    return m;
  }, [trades, year, month]);
  const net = Object.values(byDay).reduce((a, d) => a + d.net, 0);
  const lead = (new Date(year, month, 1).getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  return (
    <section className={sv.card} aria-labelledby="sv-cal">
      <div className={sv.top}>
        <div>
          <h2 id="sv-cal">{new Date(year, month, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" })}</h2>
          <p><b className={`st-num ${tone(net)}`}>{money.full(net, true)}</b> this month</p>
        </div>
        {months.length > 1 && (
          <div className={sv.nav}>
            <button type="button" onClick={() => setAt(at - 1)} disabled={at <= 0} aria-label="Earlier month"><ChevronLeft size={20} /></button>
            <button type="button" onClick={() => setAt(at + 1)} disabled={at >= months.length - 1} aria-label="Later month"><ChevronRight size={20} /></button>
          </div>
        )}
      </div>
      <div className={sv.cal}>
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <span key={d}>{d}</span>)}
        {[...Array(days)].map((_, i) => {
          const d = byDay[i + 1];
          return (
            <div key={i} style={i ? undefined : { gridColumnStart: lead + 1 }} data-tone={d ? (d.net > 0 ? "win" : d.net < 0 ? "loss" : "none") : undefined}>
              <span>{i + 1}</span>
              {d && <b className={`st-num ${tone(d.net)}`}>{money.short(d.net, true)}</b>}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function read() {
  const raw = new URLSearchParams(window.location.search).get("data");
  if (!raw) return { error: "This link is not complete" };
  try {
    return { data: JSON.parse(decodeURIComponent(escape(atob(raw)))) };
  } catch (e) {
    console.error(e);
    return { error: "This link does not work" };
  }
}

export default function ViewTrades() {
  const [{ data, error }, setLink] = useState({});
  useEffect(() => { setLink(read()); }, []);

  const meta = data?.meta || {};
  const money = useMoney(SYMBOLS.includes(meta.symbol) ? meta.symbol : "$");
  const trades = useMemo(() => (Array.isArray(data?.trades) ? data.trades : []).filter((t) => t?.closeTime).sort((a, b) => new Date(b.closeTime) - new Date(a.closeTime)), [data]);
  const s = useMemo(() => {
    const pnl = trades.map((t) => num(t.pnl));
    const sum = (l) => l.reduce((a, v) => a + v, 0);
    const wins = pnl.filter((v) => v > 0), losses = pnl.filter((v) => v < 0);
    return { net: sum(pnl), wins: wins.length, losses: losses.length, rate: pnl.length ? Math.round((wins.length / pnl.length) * 100) : 0, factor: losses.length ? sum(wins) / -sum(losses) : null, best: Math.max(0, ...pnl), worst: Math.min(0, ...pnl) };
  }, [trades]);

  if (!data && !error) return <FullPageLoader label="Opening the shared journal…" />;

  const has = (k) => trades.some((t) => num(t[k]) !== 0);
  const showEntry = has("avgEntryPrice"), showExit = has("avgExitPrice"), showRR = has("rr");

  return (
    <div className={`st st-over ${siteFonts} ${sv.page}`}>
      <Head>
        <title>Shared trades | JournalX</title>
        <meta name="robots" content="noindex" />
      </Head>
      <header className={sv.bar}>
        <a href="https://journalx.app" className={sv.word} aria-label="JournalX home">Journal<em>X</em></a>
        <a href={JOIN} className="st-btn st-btn--sm st-btn--gold">Start yours free</a>
      </header>

      <main>
        {error || !trades.length ? (
          <section className={sv.end}>
            <h1>{error || "No closed trades here yet"}</h1>
            <p>{error ? "Ask for a new link." : "The trader shared a period without any."}</p>
          </section>
        ) : (
          <>
            <div className={sv.hero}>
              <h1>{meta.account || "This trader"} {s.net < 0 ? "lost" : "made"} <span className={tone(s.net)}>{money.full(Math.abs(s.net))}</span></h1>
              <p>{[meta.timeRange, many(trades.length, "closed trade"), meta.generatedAt && `shared ${day(meta.generatedAt)}`].filter(Boolean).join(", ")}</p>
            </div>

            <dl className={sv.stats}>
              <div data-tone="violet"><dt>Trades won</dt><dd>{s.rate}%</dd><dd>{many(s.wins, "win")}, {s.losses} {s.losses === 1 ? "loss" : "losses"}</dd></div>
              <div data-tone="plan"><dt>Made for each {money.full(1).replace(/\.00$/, "")} lost</dt><dd>{s.factor === null ? "No losses" : money.full(s.factor)}</dd></div>
              <div data-tone="win"><dt>Best trade</dt><dd>{money.full(s.best, true)}</dd></div>
              <div data-tone="loss"><dt>Worst trade</dt><dd>{money.full(s.worst, true)}</dd></div>
            </dl>

            <div className={sv.two}>
              <section className={sv.card} aria-labelledby="sv-eq">
                <h2 id="sv-eq">How it added up</h2>
                <Curve trades={trades} money={money} />
              </section>
              <section className={sv.card} aria-labelledby="sv-sym">
                <h2 id="sv-sym">By symbol</h2>
                <Symbols trades={trades} money={money} />
              </section>
            </div>

            <Calendar trades={trades} money={money} />

            <section className={sv.card} aria-labelledby="sv-list">
              <h2 id="sv-list">Every trade</h2>
              <div className={sv.scroll}>
                <table>
                  <thead>
                    <tr>
                      <th>Symbol</th>
                      {showEntry && <th data-r="" data-wide="">Entry</th>}
                      {showExit && <th data-r="" data-wide="">Exit</th>}
                      {showRR && <th data-r="" data-wide="">Risk to reward</th>}
                      <th data-r="" data-wide="">Closed</th>
                      <th data-r="">Result</th>
                    </tr>
                  </thead>
                  <tbody>
                    {trades.map((t, i) => (
                      <tr key={i}>
                        <td>
                          <span className={sv.sym} data-tone={symbolTone(t.symbol)}>{t.symbol || "No symbol"}</span>{" "}
                          <span>{String(t.direction).toLowerCase() === "short" ? "Short" : "Long"}</span>
                          <small>{day(t.closeTime)}</small>
                        </td>
                        {showEntry && <td data-r="" data-wide="">{t.avgEntryPrice ? price(t.avgEntryPrice) : ""}</td>}
                        {showExit && <td data-r="" data-wide="">{t.avgExitPrice ? price(t.avgExitPrice) : ""}</td>}
                        {showRR && <td data-r="" data-wide="">{t.rr || ""}</td>}
                        <td data-r="" data-wide="">{day(t.closeTime)}</td>
                        <td data-r=""><b className={tone(num(t.pnl))}>{money.full(num(t.pnl), true)}</b></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className={sv.end}>
              <h2>See what your own trades add up to</h2>
              <p>Log them in JournalX and find out what makes you money, and what costs you.</p>
              <a href={JOIN} className="st-btn st-btn--gold">Start yours free</a>
              <p>This page is a copy made for sharing. It does not open the trader&apos;s account or notes.</p>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
