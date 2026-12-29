/* Daily loss limit sample: drag today's result and see the room that is left.
   $50,000 account, 2% daily limit, $250 risked per trade. */

import { useState } from "react";
import s from "./Landing.module.css";
import { money } from "../money";

const LIMIT = 1000;
const RISK = 250;

export default function LossLimit({ as: H = "h3" }) {
  const [pnl, setPnl] = useState(-420);
  const used = Math.min(LIMIT, Math.max(0, -pnl));
  const room = LIMIT + Math.min(0, pnl);
  const left = Math.max(0, Math.floor(room / RISK));
  const state = room <= 0 ? "stop" : left <= 1 ? "care" : "ok";
  const advice = {
    ok: `Room for ${left} more losing trades at $${RISK} each.`,
    care: left === 1 ? `One more $${RISK} loss and you should be done.` : `Your next $${RISK} loss would break the limit.`,
    stop: "Limit reached. Close the platform and review.",
  }[state];

  return (
    <div className={s.desk}>
      <div className={s.deskHead}><H className={s.deskTitle}>Today&rsquo;s risk</H><span className={s.sample}>Sample account, $50,000</span></div>
      <div className={s.deskBig}>
        <span>Room left today</span>
        <strong className="st-num" data-state={state}>${Math.max(0, room).toLocaleString("en-US")}</strong>
      </div>
      <div className={s.meter} aria-hidden="true"><i data-state={state} style={{ transform: `scaleX(${used / LIMIT})` }} /></div>
      <div className={s.meterEnds}><span>$0</span><span>Daily limit $1,000</span></div>
      <p className={s.advice} data-state={state} aria-live="polite">{advice}</p>
      <label className={s.slider} htmlFor="day-pnl">
        <span>Drag today&rsquo;s result <b className={`st-num ${pnl < 0 ? "down" : "up"}`}>{pnl === 0 ? "$0" : money(pnl)}</b></span>
        <input id="day-pnl" type="range" min="-1000" max="600" step="20" value={pnl} onChange={(e) => setPnl(Number(e.target.value))} aria-valuetext={money(pnl)} />
      </label>
    </div>
  );
}
