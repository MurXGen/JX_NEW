/* Hero sample: a trading diary open at one week. The left page is what the
   trader wrote, the right page is the account after each of eight weeks.
   Turning back to week 1 shows where the rules came from. */

import { useState } from "react";
import { diaryFont } from "@/components/site/fonts";
import { money } from "../money";
import s from "./Landing.module.css";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];

/* result of each week; the three open pages add up to their own week */
const WEEKS = [-640, -410, -230, -85, 190, 310, 455, 720];

const PAGES = [
  { week: 1, days: [-120, 80, -260, -340, null], note: ["Fourteen trades. ", "Doubled my size", " on Thursday to win it back."], tone: "loss", rule: "Three trades a day, then stop." },
  { week: 4, days: [90, -110, -105, null, 40], note: ["Fewer trades, smaller losses. Still ", "chased one", " on Wednesday."], tone: "loss", rule: "Wait 30 minutes after a loss." },
  { week: 8, days: [210, -90, 260, null, 340], note: ["Waited for the retest. ", "Followed my rules", " all week, even after Tuesday."], tone: "win", rule: "Same size next week." },
];

/* running balance as candles: each opens where the last week closed */
const CANDLES = WEEKS.map((w, i) => {
  const open = WEEKS.slice(0, i).reduce((a, b) => a + b, 0);
  return { open, close: open + w };
});
const y = (v) => 24 + ((400 - v) / 1900) * 150;

export default function Diary() {
  const [week, setWeek] = useState(8);
  const page = PAGES.find((p) => p.week === week);
  const total = CANDLES[week - 1].close;

  return (
    <div className={`${s.diary} ${diaryFont}`}>
      <div className={s.marks} role="group" aria-label="Turn to a week">
        {PAGES.map((p) => (
          <button key={p.week} type="button" aria-pressed={p.week === week} onClick={() => setWeek(p.week)}>Week {p.week}</button>
        ))}
      </div>
      <div className={s.book}>
        <div className={s.leaf} key={week}>
          <div className={s.leafHead}>
            <b>My trading diary</b>
            <span className={`st-num ${WEEKS[week - 1] > 0 ? "up" : "down"}`}>{money(WEEKS[week - 1])}</span>
          </div>
          <ul className={s.days}>
            {DAYS.map((d, i) => {
              const v = page.days[i];
              return <li key={d}><span>{d}</span><b className={`st-num ${v === null ? "" : v > 0 ? "up" : "down"}`}>{v === null ? "Off" : money(v)}</b></li>;
            })}
          </ul>
          <p className={s.hand}>{page.note[0]}<mark data-tone={page.tone}>{page.note[1]}</mark>{page.note[2]}</p>
        </div>
        <div className={s.leaf}>
          <div className={s.leafHead}>
            <b>After week {week}</b>
            <span className={`st-num ${total > 0 ? "up" : "down"}`}>{money(total)}</span>
          </div>
          <svg className={s.climb} viewBox="0 0 280 190" role="img" aria-label={`Account after each week. Down $1,365 by week 4, up $310 by week 8.`}>
            <line x1="0" x2="280" y1={y(0)} y2={y(0)} className={s.zero} />
            <text x="105" y={y(0) - 7}>Break even</text>
            {CANDLES.map((c, i) => {
              const top = y(Math.max(c.open, c.close));
              const h = Math.max(4, Math.abs(y(c.open) - y(c.close)));
              const x = 17 + i * 35;
              return (
                <g key={i} className={c.close > c.open ? s.cUp : s.cDown} opacity={i < week ? 1 : 0.2} style={{ "--i": i }}>
                  <rect x={x - 1.25} y={top - 7} width="2.5" height={h + 14} />
                  <rect x={x - 10} y={top} width="20" height={h} rx="3" />
                </g>
              );
            })}
          </svg>
          <p className={s.rule}><span>Rule I wrote</span><span className={s.hand}>{page.rule}</span></p>
        </div>
      </div>
      <p className={s.diaryNote}>Sample diary. Your results depend on your trading.</p>
    </div>
  );
}
