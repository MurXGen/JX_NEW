/* One morning across four markets: the journal entries and what the review
   pulls out of them. Pressing a trade opens its chart and lights up the lesson. Plain SVG, no chart library. */

import { useState } from "react";
import { money } from "../money";
import s from "./Landing.module.css";

const STEP = 40;
const BARS = 27;
const W = BARS * STEP;
const y = (v) => 190 - v * 2.5;

/* `closes` are 5-minute sample bars, first value is the open; from/to is the
   stretch the trade was held */
const TRADES = [
  { id: 1, symbol: "XAU/USD", name: "Gold", time: "9:42", side: "Long", size: "0.5 lot", pnl: 420, r: "+2.1R", from: 8, to: 16, note: ["Waited for the ", "retest of the open", " before I bought."], tone: "win", hits: ["retest"],
    closes: [22, 27, 33, 30, 38, 34, 29, 25, 21, 24, 31, 29, 37, 44, 42, 50, 57, 62, 58, 60, 55, 51, 54, 49, 52, 56, 53, 57] },
  { id: 2, symbol: "EUR/USD", name: "Euro", time: "10:15", side: "Short", size: "1 lot", pnl: -200, r: "-1.0R", from: 10, to: 15, note: ["Stopped out. ", "The stop never moved", "."], tone: "win", hits: ["stop"],
    closes: [58, 54, 56, 50, 45, 47, 41, 36, 38, 33, 30, 28, 33, 31, 37, 42, 47, 45, 50, 48, 53, 57, 55, 59, 56, 60, 63, 61] },
  { id: 3, symbol: "BTC/USD", name: "Bitcoin", time: "10:31", side: "Long", size: "double size", pnl: -320, r: "-1.6R", from: 12, to: 18, note: ["Jumped straight in to ", "make it back", "."], tone: "loss", hits: ["revenge", "wait"],
    closes: [18, 23, 20, 28, 26, 35, 32, 41, 47, 44, 53, 60, 66, 63, 55, 58, 46, 38, 41, 29, 24, 27, 21, 25, 22, 28, 26, 31] },
  { id: 4, symbol: "NQ", name: "Nasdaq", time: "11:20", side: "Long", size: "1 contract", pnl: 260, r: "+1.3R", from: 15, to: 23, note: ["Back to ", "normal size", ", same retest."], tone: "plan", hits: ["retest", "size"],
    closes: [44, 40, 46, 51, 48, 55, 59, 54, 57, 49, 44, 46, 38, 33, 29, 26, 31, 29, 36, 41, 39, 45, 50, 54, 52, 57, 55, 60] },
];

const LESSONS = [
  { title: "What worked", tone: "win", items: [
    { id: "retest", text: "Buying the retest", sub: "2 trades, +$680" },
    { id: "stop", text: "Leaving the stop alone", sub: "Loss kept to 1R" },
  ] },
  { title: "What leaked", tone: "loss", items: [
    { id: "revenge", text: "Revenge trade", sub: "3 minutes after a loss, -$320" },
  ] },
  { title: "Rules for tomorrow", tone: "plan", items: [
    { id: "wait", text: "Wait 30 minutes after a loss", sub: "Would have saved $320" },
    { id: "size", text: "Normal size before noon", sub: "Both wins were normal size" },
  ] },
];


function Chart({ trade: t }) {
  return (
    <div className={s.chart}>
      <svg viewBox={`0 0 ${W} 220`} preserveAspectRatio="none" role="img" aria-label={`${t.name} chart with trade ${t.id} highlighted`}>
        {[40, 90, 140, 190].map((g) => <line key={g} x1="0" x2={W} y1={g} y2={g} className={s.gridLine} />)}
        <rect
          className={t.pnl > 0 ? s.bandUp : s.bandDown}
          x={t.from * STEP} width={(t.to - t.from + 1) * STEP} y="0" height="220"
        />
        {t.closes.slice(1).map((c, i) => {
          const o = t.closes[i];
          const top = Math.max(o, c);
          const low = Math.min(o, c);
          const x = i * STEP + STEP / 2;
          return (
            <g key={i} className={c >= o ? s.cUp : s.cDown} opacity={i >= t.from && i <= t.to ? 1 : 0.38}>
              <rect x={x - 1.5} width="3" y={y(top + 2 + (i * 3) % 5)} height={(top - low + 4 + (i * 3) % 5 + (i * 2) % 4) * 2.5} />
              <rect x={x - 12} width="24" y={y(top)} height={Math.max(4, (top - low) * 2.5)} rx="2" />
            </g>
          );
        })}
      </svg>
      <span
        className={s.pin}
        data-side={t.side}
        aria-hidden="true"
        style={{ left: `${((t.from + 0.5) / BARS) * 100}%`, top: `${(y(t.closes[t.from]) / 220) * 100}%` }}
      >
        {t.id}
      </span>
    </div>
  );
}

export default function ReviewBoard() {
  const [active, setActive] = useState(1);
  const trade = TRADES.find((t) => t.id === active);
  const net = TRADES.reduce((sum, t) => sum + t.pnl, 0);

  return (
    <div className={s.board}>
      <div className={s.boardHead}>
        <span><b>{trade.name}</b> <span className={s.sample}>{trade.symbol}, 5 minutes</span></span>
        <span>4 trades, <b className="up st-num">{money(net)}</b></span>
      </div>
      <Chart trade={trade} />
      <div className={s.boardGrid}>
        <div>
          <p className={s.boardHint}>Sample journal. Press a trade to see what it taught you.</p>
          <ul className={s.trades}>
            {TRADES.map((t) => (
              <li key={t.id}>
                <button type="button" className={s.trade} aria-pressed={active === t.id} onClick={() => setActive(t.id)}>
                  <span className={s.tradeTop}>
                    <span className={s.tradeNo}>{t.id}</span>
                    <b>{t.symbol}</b>
                    <span className={s.time}>{t.side}, {t.size}</span>
                    <span className={`${s.pnl} st-num ${t.pnl > 0 ? "up" : "down"}`}>{money(t.pnl)} <small>{t.r}</small></span>
                  </span>
                  <span className={s.note}>{t.note[0]}<mark data-tone={t.tone}>{t.note[1]}</mark>{t.note[2]}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div className={s.lessons}>
          {LESSONS.map((l) => (
            <div key={l.title} className={s.lesson} data-tone={l.tone}>
              <h3 className={s.lessonTitle}>{l.title}</h3>
              <ul>
                {l.items.map((it) => (
                  <li key={it.id} data-on={trade.hits.includes(it.id)}><b>{it.text}</b><span>{it.sub}</span></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
