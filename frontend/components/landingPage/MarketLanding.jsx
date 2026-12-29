/* Template for every "[market | broker | prop firm] trading journal" page.
   Copy comes from data/marketPages, data/brokerPages and data/propFirmPages.
   kind: "market" | "broker" | "prop"; related: [[label, href]]. */

import SiteShell, { MARKETS } from "@/components/site/SiteShell";
import SiteHead, { SITE_URL, crumbLd, faqLd } from "@/components/site/SiteHead";
import PageHero from "@/components/site/PageHero";
import { CalArt, HoursArt, MarkArt, RowsArt } from "@/components/site/Art";
import LossLimit from "@/components/site/landing/LossLimit";
import { Close, Faq, Hl } from "@/components/site/landing/Sections";
import l from "@/components/site/landing/Landing.module.css";
import s from "@/components/site/Page.module.css";

/* One labelled sample trade per market */
const SAMPLES = {
  "forex-trading-journal": { title: "GBP/USD", side: "Long", rows: [["Size", "0.5 lot"], ["Session", "London"], ["Risk", "$100"]], pnl: "+$180", r: "+1.8R", lesson: "London opens pay you. Late New York does not." },
  "crypto-trading-journal": { title: "SOL perpetual", side: "Short", rows: [["Size", "40 SOL, 3x"], ["Feeling", "Rushed"], ["Risk", "$60"]], pnl: "-$60", r: "-1R", lesson: "That is your third short against the trend this week." },
  "stock-trading-journal": { title: "NVDA", side: "Long", rows: [["Size", "40 shares"], ["Held", "3 days"], ["Risk", "$120"]], pnl: "+$212", r: "+1.8R", lesson: "Swings held past day two earn most of your profit." },
  "futures-trading-journal": { title: "NQ", side: "Long", rows: [["Size", "1 contract"], ["Stop", "10 points"], ["Risk", "$200"]], pnl: "+$480", r: "+2.4R", lesson: "One contract at the open beats three at lunch." },
  "options-trading-journal": { title: "SPY call", side: "Long", rows: [["Size", "3 contracts"], ["Strategy", "Trend day"], ["Risk", "$150"]], pnl: "+$186", r: "+1.2R", lesson: "Trend day calls pay. Lottery puts do not." },
  broker: { title: "NIFTY 50 call", side: "Long", rows: [["Segment", "F&O, intraday"], ["Setup", "Opening range"], ["Risk", "₹3,000"]], pnl: "+₹4,500", r: "+1.5R", lesson: "Your first trade of the day carries the week." },
};

const EXTRA = {
  shield: ["gold", <RowsArt key="a" title="Rules, today" rows={[["Daily loss", "42% used"], ["Maximum loss", "18% used"], ["Best day share", "27% of profit"]]} />],
  clock: ["plan", <HoursArt key="a" />],
  candles: ["gold", <MarkArt key="a" title="Marked on the chart" />],
  calendar: ["win", <CalArt key="a" />],
  target: ["win", <RowsArt key="a" title="Average R by setup" rows={[["Opening range", "+0.62R", "31 trades"], ["Pullback", "+0.28R", "44 trades"], ["Reversal", "-0.35R", "19 trades"]]} />],
};

function SampleTrade({ t }) {
  const win = t.pnl.startsWith("+");
  return (
    <div className={s.cover}>
      <div className={s.sheet}>
        <div className={s.sheetHead}><b>{t.title}</b><span>Sample trade</span></div>
        <dl className={l.ticket}>
          <div><dt>Side</dt><dd><span className={l.side} style={t.side === "Short" ? { background: "var(--down-soft)" } : undefined}>{t.side}</span></dd></div>
          {t.rows.map(([a, b]) => <div key={a}><dt>{a}</dt><dd className="st-num">{b}</dd></div>)}
          <div><dt>Result</dt><dd className={`st-num ${win ? "up" : "down"}`}>{t.pnl} ({t.r})</dd></div>
        </dl>
        <div className={s.lesson}><span>What the review says</span>{t.lesson}</div>
      </div>
    </div>
  );
}

export default function MarketLanding({ cfg, kind = "market", related }) {
  const path = `/${cfg.slug}`;
  const m = cfg.market;
  const prop = kind === "prop" || cfg.slug === "prop-firm-trading-journal";
  const [tone, art] = EXTRA[cfg.extra?.icon] || EXTRA.target;
  const links = related || MARKETS.filter(([, h]) => h !== path).map(([x, h]) => [`${x} trading journal`, h]);

  const appLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "JournalX",
    applicationCategory: "FinanceApplication",
    operatingSystem: "Web, iOS, Android (PWA)",
    description: cfg.description,
    url: `${SITE_URL}${path}`,
    image: `${SITE_URL}/assets/JournalX_Banner.png`,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    publisher: { "@type": "Organization", name: "JournalX", url: SITE_URL },
  };

  const points = [
    [`Log a ${m} trade in 10 seconds`, "Quick-log just your net P&L, or capture full detail: entries, exits, size, risk, screenshots and emotions."],
    ["Import your trades from a sheet", kind === "broker"
      ? `Export your ${m} trade history and upload it with our quick or detailed CSV template.`
      : "Bulk-import with our quick or detailed CSV templates, or sync Binance futures with a read-only key."],
    [`Analytics built for ${m}`, "Win rate, R-multiples, payoff, drawdown and equity-growth candles, all computed from your real trades."],
    ["Fix your psychology leaks", "Tag emotion and discipline on every trade and see exactly what tilt, FOMO and revenge trading cost you."],
  ];

  return (
    <>
      <SiteHead
        title={cfg.title}
        desc={cfg.description}
        keywords={(cfg.keywords || []).join(", ")}
        path={path}
        ld={[appLd, faqLd(cfg.faqs || []), crumbLd([["Features", "/features"], [cfg.h1, path]])]}
      />
      <SiteShell>
        <PageHero
          crumbs={[["Features", "/features"], [cfg.eyebrow]]}
          title={cfg.h1}
          lead={cfg.intro}
          actions={[["Start free", "/register"], ["See all features", "/features"]]}
          note="Free plan, no card needed. Works on desktop and mobile."
          art={prop ? <div className={s.cover}><LossLimit as="h2" /></div> : <SampleTrade t={SAMPLES[cfg.slug] || SAMPLES.broker} />}
        />
        <section className="st-sec st-soft" aria-labelledby="what-title">
          <div className="st-wrap">
            <div className="st-head"><h2 id="what-title">What you get for <Hl>every trade</Hl></h2></div>
            <div className={s.market}>
              {cfg.extra && (
                <article className={s.extra} data-tone={tone}>
                  <header><h3>{cfg.extra.title}</h3><p>{cfg.extra.body}</p></header>
                  <div>{art}</div>
                </article>
              )}
              <ul className={s.items}>{points.map(([a, b]) => <li key={a}><h3>{a}</h3><p>{b}</p></li>)}</ul>
            </div>
          </div>
        </section>
        {cfg.faqs?.length > 0 && <Faq faqs={cfg.faqs} />}
        <section className="st-sec st-soft" aria-labelledby="more-title">
          <div className="st-wrap">
            <div className="st-head"><h2 id="more-title">More trading journals</h2></div>
            <div className={s.links}>{links.map(([x, h]) => <a key={h} href={h}>{x}</a>)}</div>
          </div>
        </section>
        <Close
          title={<>Start your {m} journal <Hl tone="#fff">today</Hl></>}
          text="Free to start, no credit card. Log in seconds or import your sheet, and read your first review tonight."
          second={["See pricing", "/pricing"]}
        />
      </SiteShell>
    </>
  );
}
