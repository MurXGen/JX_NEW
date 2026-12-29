import { useState } from "react";
import ToolPage, { Calc, Big, Say, Facts, Field, WorkedExample, Glossary } from "@/components/tools/ToolPage";

const RELATED = [
  { href: "/tools/r-multiple-calculator", label: "R-Multiple Calculator" },
  { href: "/tools/position-size-calculator", label: "Position Size Calculator" },
  { href: "/tools/pnl-calculator", label: "Profit / Loss Calculator" },
  { href: "/tools/risk-of-ruin-calculator", label: "Risk of Ruin Calculator" },
];

export default function BreakevenWinRateCalculator() {
  const [rr, setRr] = useState("2");        // reward : risk (R)
  const [winRate, setWinRate] = useState("45"); // your actual win rate (optional)

  const num = (v) => { const n = parseFloat(v); return Number.isNaN(n) ? 0 : n; };
  const R = Math.max(0, num(rr));
  const wr = Math.min(100, Math.max(0, num(winRate)));

  // Break even when p·R − (1−p) = 0  →  p = 1 / (1 + R)
  const beWinRate = R > 0 ? (1 / (1 + R)) * 100 : 100;
  const p = wr / 100;
  const expectancyR = p * R - (1 - p);
  const profitable = wr > beWinRate;
  const fmt = (n) => n.toLocaleString("en-IN", { maximumFractionDigits: 2 });

  const worked = R > 0
    ? [
        `Breakeven win rate = 1 ÷ (1 + reward:risk) = 1 ÷ (1 + ${fmt(R)}) = ${fmt(beWinRate / 100)}`,
        `${fmt(beWinRate / 100)} × 100 = ${fmt(beWinRate)}%. Above this win rate, this reward:risk makes money`,
        `Your expectancy = (win% × R) − loss% = (${fmt(wr)}% × ${fmt(R)}) − ${fmt(100 - wr)}% = ${expectancyR >= 0 ? "+" : ""}${fmt(expectancyR)}R per trade`,
      ]
    : [];

  return (
    <ToolPage
      slug="breakeven-win-rate-calculator"
      h1="Breakeven Win-Rate Calculator"
      title="Breakeven Win-Rate Calculator (Free), Win Rate vs Risk:Reward | JournalX"
      description="Free breakeven win-rate calculator. Enter your reward:risk to see the win rate you need just to break even, and whether your actual win rate gives you a real edge."
      keywords={["breakeven win rate calculator", "win rate calculator trading", "risk reward win rate", "minimum win rate calculator", "trading expectancy calculator", "win rate vs risk reward"]}
      intro="A higher reward:risk needs a lower win rate to make money, and vice-versa. Enter your reward:risk to see the win rate you must beat just to break even, then add your real win rate to see if you actually have an edge."
      explainer={[
        { h: "Win rate and reward:risk are a pair", p: "Neither number means anything alone. A 35% win rate is excellent at 3R reward:risk, but a losing strategy at 1R. This tool ties them together so you stop chasing 'high win rate' for its own sake." },
        { h: "The breakeven line", p: "With reward:risk R, you break even at a win rate of 1 ÷ (1 + R). At 1R you need 50%; at 2R only 33.3%; at 3R just 25%. Beat that line and you're profitable; fall short and you bleed, however good it feels." },
        { h: "Turn it into expectancy", p: "Above the line, your edge is positive expectancy, average R per trade. JournalX measures your real win rate and average R from logged trades, so you can see whether your live edge matches the plan." },
      ]}
      faqs={[
        ["What win rate do I need to be profitable?", "It depends on your reward:risk. Breakeven win rate = 1 ÷ (1 + reward:risk). At 2R you only need to win about 33.3% of trades to break even; anything above is profit."],
        ["Is a high win rate good?", "Not on its own. A 70% win rate with tiny winners and big losers loses money. Always read win rate together with reward:risk and expectancy."],
        ["What is expectancy?", "Your average result per trade in R: (win% × reward) − loss%. Positive expectancy means the strategy makes money over many trades; negative means it doesn't, regardless of size."],
      ]}
      related={RELATED}
    >
      <Calc
        tone={R <= 0 ? "none" : profitable ? "win" : "loss"}
        inputs={<>
          <Field id="bw-rr" label="Reward : risk" value={rr} onChange={setRr} unit="R" end />
          <Field id="bw-wr" label="Your win rate (optional)" value={winRate} onChange={setWinRate} unit="%" end />
        </>}
      >
        {R <= 0 ? (
          <Say>Enter a reward:risk above 0 (e.g. 2 means a typical winner is twice your risk).</Say>
        ) : (
          <>
            <Big label="Breakeven win rate" value={`${fmt(beWinRate)}%`} />
            <Say>
              Your {fmt(wr)}% win rate is <b>{profitable ? "above" : "not above"}</b> that line at {fmt(R)}R,{" "}
              {profitable ? "so you have a real edge." : expectancyR < 0 ? "so this combination loses money over time." : "so you only break even."}
            </Say>
            <Facts rows={[
              ["Your expectancy", `${expectancyR >= 0 ? "+" : ""}${fmt(expectancyR)}R`, { tone: expectancyR >= 0 ? "up" : "down", sub: "per trade" }],
              ["Edge", profitable ? "Positive" : expectancyR < 0 ? "Negative" : "None", { tone: profitable ? "up" : "down" }],
            ]} />
          </>
        )}
      </Calc>

      <WorkedExample lines={worked} />

      <Glossary
        items={[
          ["Reward : risk (R)", "How big your typical winner is versus your risk. 2R means you aim to make twice what you risk on each trade."],
          ["Breakeven win rate", "The minimum win rate that makes a given reward:risk neither win nor lose money: 1 ÷ (1 + reward:risk)."],
          ["Expectancy", "Average profit per trade in R = (win% × reward) − loss%. Positive = the strategy makes money over time."],
          ["Edge", "Whether your real win rate clears the breakeven line for your reward:risk. Positive edge = profitable; negative = a leak."],
        ]}
      />
    </ToolPage>
  );
}
BreakevenWinRateCalculator.site = true;
