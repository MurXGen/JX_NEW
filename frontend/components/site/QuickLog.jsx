/* Working sample of the quick log on /features. Nothing is stored. */

import { useState } from "react";
import { Field, Seg } from "./Field";
import { money } from "./money";
import s from "./Page.module.css";

const SYMBOLS = ["XAU/USD", "BTC/USD", "EUR/USD", "NQ"];

export default function QuickLog() {
  const [symbol, setSymbol] = useState(SYMBOLS[0]);
  const [side, setSide] = useState("win");
  const [amount, setAmount] = useState("180");
  const [trades, setTrades] = useState([["EUR/USD", -95], ["NQ", 240]]);
  const value = Math.round(Math.abs(Number(amount)) || 0);
  const total = trades.reduce((a, [, n]) => a + n, 0);

  const save = (e) => {
    e.preventDefault();
    if (!value) return;
    setTrades([...trades, [symbol, side === "win" ? value : -value]].slice(-4));
  };

  return (
    <div className={s.cover}>
      <div className={s.sheet}>
        <div className={s.sheetHead}><b>Quick log</b><span>Try it, nothing is saved</span></div>
        <form className={s.form} onSubmit={save}>
          <div className={s.pick} role="group" aria-label="Symbol">
            {SYMBOLS.map((x) => <button key={x} type="button" aria-pressed={symbol === x} onClick={() => setSymbol(x)}>{x}</button>)}
          </div>
          <div className={s.logRow}>
            <Seg label="Result" value={side} onChange={setSide} options={[["win", "Won", "win"], ["loss", "Lost", "loss"]]} />
            <Field id="ql-amount" label={<span className="st-sr">Amount in dollars</span>} unit="$" value={amount} onChange={setAmount} maxLength={7} />
          </div>
          <button type="submit" className={`st-btn st-btn--gold ${s.save}`}>Save trade</button>
        </form>
        <ul className={s.dayList} aria-live="polite">
          {trades.map(([sym, n], i) => <li key={`${i}-${sym}`}><span>{sym}</span><b className={`st-num ${n > 0 ? "up" : "down"}`}>{money(n)}</b></li>)}
        </ul>
        <div className={s.dayTotal}><span>Today</span><span className={`st-num ${total < 0 ? "down" : "up"}`}>{total === 0 ? "$0" : money(total)}</span></div>
      </div>
    </div>
  );
}
