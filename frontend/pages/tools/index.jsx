/* /tools: the five free calculators, each with a worked answer on its card. */

import SiteShell from "@/components/site/SiteShell";
import SiteHead, { SITE_URL, crumbLd } from "@/components/site/SiteHead";
import PageHero from "@/components/site/PageHero";
import { Close, Hl } from "@/components/site/landing/Sections";
import s from "@/components/site/Page.module.css";

/* path, title, text, tone, example question, example answer */
const TOOLS = [
  ["position-size", "Position Size Calculator", "Find the exact quantity to trade so no single loss hurts your account, plus reward and R:R.", "gold", "Risk ₹1,000 with a ₹2 stop", "500 units"],
  ["r-multiple", "R-Multiple Calculator", "Measure any trade in R, the way professionals track risk and reward.", "win", "Risk ₹2, make ₹6", "+3R"],
  ["pnl", "Profit / Loss Calculator", "Exact profit, loss and % return for any long or short trade, after fees.", "win", "Buy 100 at ₹100, sell at ₹106", "+₹600"],
  ["breakeven-win-rate", "Breakeven Win-Rate Calculator", "The win rate you need to beat for any reward:risk, and whether you have an edge.", "plan", "Reward is twice the risk", "33.33%"],
  ["risk-of-ruin", "Risk of Ruin Calculator", "See the chance of blowing your account, from 5,000 simulated runs.", "loss", "How likely is a 50% drawdown?", "Run it"],
].map(([p, ...r]) => [`/tools/${p}-calculator`, ...r]);

const TITLE = "Free Trading Calculators, Position Size, R-Multiple & Risk of Ruin | JournalX";
const DESC = "Free trading calculators for retail traders: position size, R-multiple and risk of ruin. No signup, calculate your risk in seconds, then journal it in JournalX.";
const KEYWORDS = "trading calculators, position size calculator, r multiple calculator, risk of ruin calculator, free trading tools, risk management calculator india";

const LIST_LD = {
  "@context": "https://schema.org",
  "@type": "ItemList",
  name: "Free trading calculators",
  itemListElement: TOOLS.map(([href, name], i) => ({ "@type": "ListItem", position: i + 1, name, url: `${SITE_URL}${href}` })),
};

export default function ToolsIndex() {
  return (
    <>
      <SiteHead title={TITLE} desc={DESC} keywords={KEYWORDS} path="/tools" ld={[LIST_LD, crumbLd([["Tools", "/tools"]])]} />
      <SiteShell>
        <PageHero
          crumbs={[["Tools"]]}
          title="Free trading calculators"
          lead="Quick, no-signup tools to size your risk like a professional. Calculate here, then let JournalX track it on every trade."
        />
        <section className={s.plansSec} aria-label="Calculators">
          <div className="st-wrap">
            <ul className={s.toolList}>
              {TOOLS.map(([href, title, text, tone, q, a]) => (
                <li key={href}><a href={href} data-tone={tone}>
                  <h2>{title}</h2>
                  <p>{text}</p>
                  <span className={s.sum}>{q}<b className="st-num">{a}</b></span>
                </a></li>
              ))}
            </ul>
          </div>
        </section>
        <Close
          title={<>Stop calculating <Hl tone="#fff">in your head</Hl></>}
          text="JournalX logs every trade and works out your risk, R-multiples and drawdown for you. Free to start, no card."
          second={["See all features", "/features"]}
        />
      </SiteShell>
    </>
  );
}
ToolsIndex.site = true;
