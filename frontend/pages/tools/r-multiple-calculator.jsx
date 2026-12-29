import { useState } from "react";
import ToolPage, { Calc, Big, Say, Facts, Warn, Field, Seg, WorkedExample, Glossary } from "@/components/tools/ToolPage";

const RELATED = [
  { href: "/tools/position-size-calculator", label: "Position Size Calculator" },
  { href: "/tools/pnl-calculator", label: "Profit / Loss Calculator" },
  { href: "/tools/breakeven-win-rate-calculator", label: "Breakeven Win-Rate" },
  { href: "/tools/risk-of-ruin-calculator", label: "Risk of Ruin Calculator" },
];

export default function RMultipleCalculator() {
  const [dir, setDir] = useState("long");
  const [entry, setEntry] = useState("100");
  const [stop, setStop] = useState("98");
  const [exit, setExit] = useState("106");

  const num = (v) => { const n = parseFloat(v); return Number.isNaN(n) ? 0 : n; };
  const en = num(entry), st = num(stop), ex = num(exit);
  const sign = dir === "long" ? 1 : -1;
  const riskPerUnit = Math.abs(en - st);
  const pnlPerUnit = (ex - en) * sign;
  const rMultiple = riskPerUnit > 0 ? pnlPerUnit / riskPerUnit : 0;
  const fmt = (n) => n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
  const rupees = (n) => `${n < 0 ? "-" : ""}₹${fmt(Math.abs(n))}`;

  // sanity: for a long the stop sits below entry; for a short, above.
  const stopWrongSide = riskPerUnit > 0 && ((dir === "long" && st > en) || (dir === "short" && st < en));

  const worked = riskPerUnit > 0
    ? [
        `Risk per unit (1R) = |entry − stop| = |${fmt(en)} − ${fmt(st)}| = ₹${fmt(riskPerUnit)}`,
        `P&L per unit = (exit − entry) ${dir === "short" ? "× −1 (short)" : ""} = ${rupees(pnlPerUnit)}`,
        `R-multiple = P&L per unit ÷ 1R = ${rupees(pnlPerUnit)} ÷ ₹${fmt(riskPerUnit)} = ${rMultiple >= 0 ? "+" : ""}${fmt(rMultiple)}R`,
      ]
    : [];

  return (
    <ToolPage
      slug="r-multiple-calculator"
      h1="R-Multiple Calculator"
      title="R-Multiple Calculator (Free), Risk/Reward in R | JournalX"
      description="Free R-multiple calculator. Enter your entry, stop and exit to get the R-multiple of any trade, the single best way to measure performance independent of position size."
      keywords={["r multiple calculator", "r-multiple calculator", "risk reward calculator", "what is r multiple", "rr ratio calculator", "trading expectancy"]}
      intro="Enter your entry, stop and exit and get the trade's R-multiple, how many multiples of your risk you made or lost. Thinking in R instead of rupees is how professionals compare trades fairly across any size or instrument."
      explainer={[
        { h: "What is an R-multiple?", p: "1R is the amount you risked on a trade, the distance from entry to stop. If you risk ₹2 per share and make ₹6, that's a +3R trade. Losing your full stop is −1R. R turns every trade onto the same scale, so a ₹500 trade and a ₹5,000 trade are directly comparable." },
        { h: "Why pros track R, not rupees", p: "Rupee P&L is distorted by position size; R is pure performance. A trader averaging +0.4R per trade with a 45% win rate is profitable and scalable, something the raw P&L number alone can hide." },
        { h: "R + expectancy", p: "String your R-multiples together and you get expectancy: your average R per trade. Positive expectancy means more size compounds you; negative means it just speeds up the damage. JournalX computes your R distribution and expectancy automatically from your logged trades." },
      ]}
      faqs={[
        ["How is R-multiple calculated?", "R-multiple = profit or loss ÷ initial risk. Initial risk is the distance from entry to stop. Example: entry ₹100, stop ₹98 (risk ₹2), exit ₹106 (profit ₹6) = +3R."],
        ["What is a good R-multiple?", "There's no single 'good' number, it depends on your win rate. With a 40% win rate you need winners averaging well above 1.5R to be profitable; with 60% you can profit on smaller R. Track both together."],
        ["What does a negative R mean?", "A negative R means a losing trade. −1R is a full stop-loss hit; −0.5R means you exited for half your planned risk. Losses bigger than −1R mean you're not respecting your stop."],
      ]}
      related={RELATED}
    >
      <Calc
        tone={riskPerUnit === 0 ? "none" : rMultiple >= 0 ? "win" : "loss"}
        inputs={<>
          <Seg label="Direction" value={dir} onChange={setDir} options={[["long", "Long"], ["short", "Short"]]} />
          <Field id="rm-entry" label="Entry price" value={entry} onChange={setEntry} unit="₹" />
          <Field id="rm-stop" label="Stop-loss price" value={stop} onChange={setStop} unit="₹" />
          <Field id="rm-exit" label="Exit price" value={exit} onChange={setExit} unit="₹" />
        </>}
      >
        {riskPerUnit === 0 ? (
          <Say>Entry and stop can&apos;t be equal, there&apos;s no risk to measure against.</Say>
        ) : (
          <>
            <Big label="R-multiple" value={`${rMultiple >= 0 ? "+" : ""}${fmt(rMultiple)}R`} />
            <Say>You {rMultiple >= 0 ? "made" : "lost"} <b>{fmt(Math.abs(rMultiple))} times</b> the amount you risked.</Say>
            <Facts rows={[
              ["Risk per unit (1R)", `₹${fmt(riskPerUnit)}`],
              ["P&L per unit", `${rupees(pnlPerUnit)}`, { tone: pnlPerUnit >= 0 ? "up" : "down" }],
            ]} />
            {stopWrongSide && (
              <Warn>For a {dir} trade the stop usually sits {dir === "long" ? "below" : "above"} the entry. Double-check your stop and direction.</Warn>
            )}
          </>
        )}
      </Calc>

      <WorkedExample lines={worked} />

      <Glossary
        items={[
          ["R-multiple", "Your result measured in units of risk. +3R means you made three times what you risked; −1R means you lost exactly your planned risk (a clean stop-out)."],
          ["1R (initial risk)", "The distance from your entry to your stop, the most you planned to lose on the trade. It's the yardstick everything else is measured against."],
          ["Expectancy", "Your average R across many trades. +0.3R expectancy means each trade is worth, on average, 0.3× your risk, the core number that tells you if a strategy makes money."],
        ]}
      />
    </ToolPage>
  );
}
RMultipleCalculator.site = true;
