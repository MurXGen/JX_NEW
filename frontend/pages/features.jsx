/* /features: a working quick log, then every feature in four groups. */

import SiteShell from "@/components/site/SiteShell";
import SiteHead, { SITE_URL, crumbLd } from "@/components/site/SiteHead";
import PageHero from "@/components/site/PageHero";
import QuickLog from "@/components/site/QuickLog";
import { CalArt, MarkArt, RowsArt } from "@/components/site/Art";
import LossLimit from "@/components/site/landing/LossLimit";
import { Brokers, Close, Compare, Hl } from "@/components/site/landing/Sections";
import s from "@/components/site/Page.module.css";

const TITLE = "Trading Journal Features: Analytics, Psychology & Risk | JournalX";
const DESC =
  "Every JournalX trading journal feature: 10-second trade logging, CSV and exchange import, equity curve and R-multiple analytics, drawdown tracking, trading psychology scoring, a P&L calendar and chart trade marking, on desktop and mobile.";
const KEYWORDS = "trading journal features, trade analytics, equity curve, R-multiple, drawdown tracker, trading psychology, P&L calendar, mark trades on chart, mobile trading journal, journalx features";

const PRICES = [["EUR/USD", "1.08425", "forex"], ["ES", "5,412.25", "futures"], ["NVDA", "128.40", "stock"], ["SPY 540 call", "3.15", "option"], ["SHIB/USDT", "0.00001742", "crypto"]];

const GROUPS = [
  {
    id: "logging", tone: "gold", name: "Logging & import",
    text: "Log in seconds or import your full history, with all the context that turns numbers into lessons.",
    title: <>Capture every trade <Hl>in seconds</Hl></>, art: <MarkArt />,
    items: [
      ["10-second quick log", "Log just your net P&L, or go deep with entries, exits, size, risk and notes. Your choice, every time."],
      ["Detailed journaling", "Strategy, market condition, timeframe, confidence, emotions and mistakes: the context that turns numbers into lessons."],
      ["Mark trades on a chart", "Drop your entry and exit on a live chart; prices fill automatically and the marked chart shows on the trade details."],
      ["CSV & broker import", "Bulk-import with our quick or detailed CSV templates, or connect a read-only exchange key to auto-sync your history."],
    ],
  },
  {
    id: "analytics", tone: "win", name: "Analytics",
    text: "Every metric recalculates the moment a trade is logged, so your review always reflects reality.",
    title: <>Find your edge <Hl>in the data</Hl></>, art: <CalArt />,
    items: [
      ["Equity-growth candles", "Your account growth as candlesticks, not a flat line, so drawdowns become visible and fixable."],
      ["R-multiples & expectancy", "Win rate, payoff, profit factor, expectancy and R-multiple distributions, computed from your real trades."],
      ["Per-strategy & per-session", "See which setups, sessions and instruments actually make you money, and which quietly bleed it."],
      ["P&L calendar & heatmap", "A colour-coded calendar and activity heatmap make consistency impossible to fake."],
    ],
  },
  {
    id: "risk-psychology", tone: "loss", name: "Risk & psychology",
    text: "Measure the habits and risk decisions behind your results, then fix them one at a time.",
    title: <>Protect the account <Hl>and the mind</Hl></>, art: <LossLimit />,
    items: [
      ["Drawdown & consistency", "Track trailing and daily drawdown and consistency: the rules that keep any account alive, personal or funded."],
      ["Planned vs realised R:R", "Fixed-risk position sizing and planned-vs-actual risk/reward on every trade."],
      ["Psychology & discipline scoring", "Tag emotion and discipline at entry; see exactly what tilt, FOMO and revenge trading cost you."],
      ["Hold-time & timeframe analysis", "Disposition-effect, hold-time and timeframe breakdowns reveal the habits behind your results."],
    ],
  },
  {
    id: "markets-platform", tone: "plan", name: "Markets & platform",
    text: "One trading journal for every market and device, fast and private by default.",
    title: <>Everywhere <Hl>you trade</Hl></>, art: <RowsArt title="One log, any market" rows={PRICES} />,
    items: [
      ["All markets, any currency", "Forex, futures, stocks, options and crypto. Log any instrument in any currency, with adaptive price precision."],
      ["Live market context", "Ticker tape, heatmaps, an economic calendar, news and an 'if you'd held' live price check on closed trades."],
      ["Desktop & mobile", "A fully responsive web app plus an installable app. Journal on your laptop or log from your phone instantly."],
      ["Fast, private & yours", "Full trade-log analysis in under 10 seconds. Your data stays private, and JournalX is a tool, never a broker."],
    ],
  },
];


const APP_LD = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "JournalX",
  applicationCategory: "FinanceApplication",
  operatingSystem: "Web, iOS, Android (PWA)",
  description: DESC,
  url: `${SITE_URL}/features`,
  image: `${SITE_URL}/assets/JournalX_Banner.png`,
  featureList: GROUPS.flatMap((g) => g.items.map(([title]) => title)),
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  publisher: { "@type": "Organization", name: "JournalX", url: SITE_URL },
};

export default function FeaturesPage() {
  return (
    <>
      <SiteHead title={TITLE} desc={DESC} keywords={KEYWORDS} path="/features" ld={[APP_LD, crumbLd([["Features", "/features"]])]} />
      <SiteShell>
        <PageHero
          crumbs={[["Features"]]}
          title="Trading journal features that turn trades into a real edge"
          lead="From a 10-second log to full risk and psychology analytics, for stocks, options, futures, forex and crypto, on your own account or a funded one."
          actions={[["Start free", "/register"], ["See pricing", "/pricing"]]}
          note="Free plan, no card needed. Works on desktop and mobile."
          art={<QuickLog />}
        />
        <nav className={s.jump} aria-label="Feature categories">
          <div className="st-wrap"><ul>{GROUPS.map((g) => <li key={g.id}><a href={`#${g.id}`}>{g.name}</a></li>)}</ul></div>
        </nav>
        {GROUPS.map((g, i) => (
          <section key={g.id} id={g.id} className={`st-sec ${s.group} ${i % 2 ? "st-soft" : ""}`} aria-labelledby={`${g.id}-title`}>
            <div className="st-wrap">
              <div className="st-head st-axis">
                <h2 id={`${g.id}-title`}>{g.title}</h2>
                <p className="st-lead">{g.text}</p>
              </div>
              <div className={s.groupGrid} data-flip={i % 2 ? "" : undefined}>
                <div className={s.stage} data-tone={g.tone}>{g.art}</div>
                <ul className={s.items}>
                  {g.items.map(([title, body]) => <li key={title}><h3>{title}</h3><p>{body}</p></li>)}
                </ul>
              </div>
            </div>
          </section>
        ))}
        <Brokers />
        <Compare />
        <Close />
      </SiteShell>
    </>
  );
}
FeaturesPage.site = true;
