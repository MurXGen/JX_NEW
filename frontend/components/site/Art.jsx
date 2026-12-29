/* Small sample pictures of the product, shared by the landing, feature and
   market pages. Plain HTML and SVG, no data loading. */

import { money } from "./money";
import s from "./landing/Landing.module.css";

const toneOf = (v) => (/^[+]/.test(v) ? "up" : /^-/.test(v) ? "down" : "");

export function Paper({ title, children }) {
  return <div className={s.paper}><b className={s.paperTitle}>{title}</b>{children}</div>;
}

/* rows: [label, value, small?] */
export function RowsArt({ title, rows }) {
  return (
    <Paper title={title}>
      <ul className={s.rows}>
        {rows.map(([a, b, small]) => (
          <li key={a}><span>{a} {small && <small>{small}</small>}</span><b className={`st-num ${toneOf(b)}`}>{b}</b></li>
        ))}
      </ul>
    </Paper>
  );
}

export function MarkArt({ title = "Gold, 15 minutes" }) {
  return (
    <Paper title={title}>
      <svg className={s.mark} viewBox="0 0 400 130" aria-hidden="true">
        <rect x="150" y="14" width="250" height="52" className={s.bandUp} /><rect x="150" y="66" width="250" height="32" className={s.bandDown} />
        <polyline points="0,96 40,84 80,104 120,74 150,66 185,78 220,50 255,56 290,32 325,38 360,16 400,20" />
        <line x1="150" x2="400" y1="66" y2="66" /><circle cx="150" cy="66" r="6" />
      </svg>
      <div className={s.legend}><span className="up">Target +2R</span><span>Entry</span><span className="down">Stop -1R</span></div>
    </Paper>
  );
}

const HOURS = [["9:30", 62], ["10:30", 34], ["11:30", -18], ["12:30", -46], ["1:30", -12], ["2:30", 20], ["3:30", 41]];

export function HoursArt() {
  return (
    <Paper title="Result by hour">
      <div className={s.hours} role="img" aria-label="Sample result by hour: best at 9:30, worst at 12:30">
        {HOURS.map(([h, v]) => <span key={h}><i data-tone={v > 0 ? "win" : "loss"} style={{ height: Math.abs(v), marginTop: v > 0 ? 62 - v : 62 }} /><small>{h}</small></span>)}
      </div>
    </Paper>
  );
}

const DAYS = [180, -95, 240, 60, null, 310, -140, 85, 120, -60, -210, 95, 330, null, 150, 75, -120, 205, 260, 90];
const traded = DAYS.filter((d) => d !== null);
const MONTH = traded.reduce((a, b) => a + b, 0);
const GREEN = traded.filter((d) => d > 0).length;

export function CalArt() {
  return (
    <div className={s.paper}>
      <div className={s.calHead}><b className={s.paperTitle}>March</b><span><b className="up st-num">{money(MONTH)}</b>, {GREEN} of {traded.length} days green</span></div>
      <ol className={s.cal}>
        {DAYS.map((d, i) => (
          <li key={i} data-tone={d === null ? "none" : d > 0 ? "win" : "loss"}>
            <span>{Math.floor(i / 5) * 7 + (i % 5) + 2}</span>
            <b className="st-num">{d === null ? "Off" : money(d)}</b>
          </li>
        ))}
      </ol>
    </div>
  );
}
