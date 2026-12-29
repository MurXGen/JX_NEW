import { useState } from "react";
import ToolPage, { Calc, Big, Say, Facts, Field, Seg, WorkedExample, Glossary } from "@/components/tools/ToolPage";

const RELATED = [
  { href: "/tools/position-size-calculator", label: "Position Size Calculator" },
  { href: "/tools/r-multiple-calculator", label: "R-Multiple Calculator" },
  { href: "/tools/breakeven-win-rate-calculator", label: "Breakeven Win-Rate" },
  { href: "/tools/risk-of-ruin-calculator", label: "Risk of Ruin Calculator" },
];

export default function PnlCalculator() {
  const [dir, setDir] = useState("long");
  const [entry, setEntry] = useState("100");
  const [exit, setExit] = useState("106");
  const [qty, setQty] = useState("100");
  const [fees, setFees] = useState(""); // optional total fees ₹

  const num = (v) => { const n = parseFloat(v); return Number.isNaN(n) ? 0 : n; };
  const en = num(entry), ex = num(exit), q = num(qty), fee = num(fees);
  const sign = dir === "long" ? 1 : -1;
  const gross = (ex - en) * sign * q;
  const net = gross - fee;
  const cost = en * q;
  const pct = cost > 0 ? (net / cost) * 100 : 0;
  const fmt = (n) => n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
  const rupees = (n) => `${n < 0 ? "-" : ""}₹${fmt(Math.abs(n))}`;
  const valid = q > 0 && en > 0;

  const worked = valid
    ? [
        `Gross P&L = (exit − entry) ${dir === "short" ? "× −1 (short) " : ""}× quantity = (${fmt(ex)} − ${fmt(en)}) × ${fmt(q)} = ${rupees(gross)}`,
        ...(fee ? [`Net P&L = gross − fees = ${rupees(gross)} − ₹${fmt(fee)} = ${rupees(net)}`] : []),
        `Return = net P&L ÷ position cost = ${rupees(net)} ÷ ₹${fmt(cost)} = ${pct >= 0 ? "+" : ""}${fmt(pct)}%`,
      ]
    : [];

  return (
    <ToolPage
      slug="pnl-calculator"
      h1="Profit / Loss (P&L) Calculator"
      title="Profit & Loss Calculator (Free), Trade P&L and % Return | JournalX"
      description="Free trade P&L calculator. Enter entry, exit, quantity and fees to get your exact profit or loss and percentage return, for long or short trades, in ₹."
      keywords={["profit loss calculator", "pnl calculator", "trade profit calculator", "stock profit calculator india", "percentage return calculator", "short selling profit calculator"]}
      intro="Enter your entry, exit, quantity and (optionally) fees to get the exact profit or loss on a trade and your percentage return, for both long and short positions."
      explainer={[
        { h: "How trade P&L is calculated", p: "For a long, profit = (exit − entry) × quantity. For a short you flip the sign, since you profit when price falls. Subtract brokerage and charges to get your net P&L, then divide by the position cost for your percentage return." },
        { h: "Gross vs net", p: "Gross P&L ignores costs; net P&L subtracts brokerage, STT, exchange and other fees. On small or frequent trades, fees can quietly turn a 'winner' into a loss, always look at net." },
        { h: "P&L is only half the story", p: "Two traders can have the same P&L with completely different risk. That's why JournalX pairs every P&L with its R-multiple, so you see not just what you made, but how much risk it took to make it." },
      ]}
      faqs={[
        ["How do I calculate profit on a trade?", "Profit = (exit − entry) × quantity for a long; reverse the sign for a short. Example: buy 100 at ₹100, sell at ₹106 → (106 − 100) × 100 = ₹600 gross."],
        ["How do I calculate percentage return?", "Percentage return = net P&L ÷ position cost × 100, where position cost = entry × quantity. ₹600 on a ₹10,000 position is a 6% return."],
        ["Does it work for short selling?", "Yes, pick 'Short' and a fall in price shows as profit. Profit = (entry − exit) × quantity."],
      ]}
      related={RELATED}
    >
      <Calc
        tone={!valid ? "none" : net >= 0 ? "win" : "loss"}
        inputs={<>
          <Seg label="Direction" value={dir} onChange={setDir} options={[["long", "Long"], ["short", "Short"]]} />
          <Field id="pl-entry" label="Entry price" value={entry} onChange={setEntry} unit="₹" />
          <Field id="pl-exit" label="Exit price" value={exit} onChange={setExit} unit="₹" />
          <Field id="pl-qty" label="Quantity (units)" value={qty} onChange={setQty} />
          <Field id="pl-fees" label="Fees / charges (optional)" value={fees} onChange={setFees} unit="₹" placeholder="brokerage + taxes" />
        </>}
      >
        {!valid ? (
          <Say>Enter an entry price and a quantity above 0.</Say>
        ) : (
          <>
            <Big label={net >= 0 ? "You made" : "You lost"} value={`₹${fmt(Math.abs(net))}`} />
            <Say>That is a <b>{pct >= 0 ? "+" : ""}{fmt(pct)}%</b> return on ₹{fmt(cost)} deployed.</Say>
            <Facts rows={[
              ["Gross P&L", `${rupees(gross)}`, { tone: gross >= 0 ? "up" : "down" }],
              fee > 0 && ["Fees", `₹${fmt(fee)}`, { tone: "down" }],
              ["Net P&L", `${rupees(net)}`, { tone: net >= 0 ? "up" : "down" }],
              ["Return", `${pct >= 0 ? "+" : ""}${fmt(pct)}%`, { tone: net >= 0 ? "up" : "down" }],
            ]} />
          </>
        )}
      </Calc>

      <WorkedExample lines={worked} />

      <Glossary
        items={[
          ["Gross P&L", "Your raw profit or loss before any costs, just (exit − entry) × quantity (sign flipped for shorts)."],
          ["Net P&L", "What actually lands in your account: gross P&L minus brokerage, STT, exchange and other charges."],
          ["Return %", "Net P&L as a percentage of the money you put in (entry × quantity), lets you compare trades of different sizes fairly."],
        ]}
      />
    </ToolPage>
  );
}
PnlCalculator.site = true;
