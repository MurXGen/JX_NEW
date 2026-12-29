/* JournalX landing page, white design (docs/UI_REVAMP_PHASES.md, phase 1).
   Server-rendered HTML plus three small interactive samples. Keep chart and
   animation libraries out of this file: see the performance budget. */

import { useEffect } from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import Cookies from "js-cookie";
import SiteShell from "@/components/site/SiteShell";
import Diary from "@/components/site/landing/Diary";
import ReviewBoard from "@/components/site/landing/ReviewBoard";
import Pricing from "@/components/site/landing/Pricing";
import { After, Brokers, Close, Compare, Faq, Guides, Hl, How, Limit, Markets, More } from "@/components/site/landing/Sections";
import s from "@/components/site/landing/Landing.module.css";
import { fmtDate, getAllPosts } from "@/utils/blogs";
import { PLANS_CONFIG } from "@/utils/plans";

const SITE_URL = "https://journalx.app";
const TITLE = "Trading Journal for Funded & Prop Firm Traders | JournalX";
const DESC =
  "The trading journal for funded & prop firm traders. Track win rate, R-multiple, drawdown and psychology across forex, futures, stocks & crypto. Start free, no card.";

const FAQS = [
  ["What is a trading journal and why do I need one?", "A trading journal is a record of every trade you take, entry, exit, size, risk, strategy and how you felt, turned into analytics you can review. You need one because profitability comes from removing repeated mistakes, and you can only fix a leak you can measure. JournalX automates the analysis so a few seconds of logging becomes a complete picture of your win rate, R-multiples, drawdown and psychology, and your weekly review finally tells the truth about your edge."],
  ["Is JournalX free?", "Yes, you can start free with no credit card required, and every new account starts with a 7-day free trial of Pro. The free plan is enough to log trades and see your core analytics; paid plans unlock advanced analytics, higher limits, auto-import and unlimited chart logging."],
  ["Is JournalX good for funded and prop firm traders?", "Yes, JournalX is built for funded and prop firm traders. Track your trailing and daily drawdown, monitor consistency, and use psychology and discipline analytics to protect your funded account and pass evaluations with firms like FTMO, Topstep and Apex. Your discipline becomes a number you can manage before it costs you the account."],
  ["Which markets and instruments does it support?", "Stocks, options, forex, futures and crypto, log any instrument in any currency. JournalX handles spot and leveraged positions, longs and shorts, and adapts price precision automatically so small-priced assets like SHIB or forex pairs are shown correctly."],
  ["How is JournalX different from a spreadsheet?", "A spreadsheet stores numbers; JournalX turns them into insight. Logging takes about ten seconds instead of five minutes, and you instantly get equity-growth candlesticks, an R-multiple distribution, a colour-coded P&L calendar, per-strategy and per-session breakdowns, drawdown tracking and a discipline score, all computed from your real trades, with nothing to maintain or break."],
  ["Can I import my existing trades?", "Yes. Import a CSV using our template, or connect Binance futures with a read-only key to sync your trade history. You can also log trades manually, with a quick one-field P&L log or a detailed entry, or mark your entry and exit directly on a chart."],
  ["Does JournalX track trading psychology and emotions?", "Yes. You can tag your emotion and confidence at entry and flag mistakes like FOMO, revenge trading, moving stops or oversizing. JournalX then quantifies how those behaviours affect your results, so vague advice like ‘control your psychology’ becomes a measurable score you can watch improve."],
  ["Do you store my exchange API keys safely?", "We only ever use read-only API keys, they cannot place trades or withdraw funds, and they are stored locally on your device purely to fetch your trade history. JournalX never holds your money or executes trades."],
  ["Can I journal on mobile?", "Absolutely, JournalX is fully responsive with a dedicated mobile experience, an installable app and a quick-log flow designed for logging on the go right after you close a trade."],
  ["Is my trading data private?", "Yes. Your trades are yours. We use your data only to provide the analytics in your account, your local cache stays on your device for fast, offline-friendly access, and we never sell your data. JournalX is a software tool, not a broker or financial service."],
  ["How quickly will I see my trading analytics?", "Immediately. The moment a trade is logged or imported, JournalX recomputes your metrics, typically a full trade-log analysis in under ten seconds, so your dashboard, equity curve and calendar are always up to date."],
];

const APP_LD = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "JournalX",
  applicationCategory: "FinanceApplication",
  operatingSystem: "Web, iOS, Android",
  description: DESC,
  url: SITE_URL,
  image: `${SITE_URL}/assets/JournalX_Banner.png`,
  featureList: [
    "In-depth trade-log analysis and pattern detection",
    "Funded & prop firm account tracking with drawdown alerts",
    "Trading psychology, emotion and discipline scoring",
    "Win rate, R-multiple, profit factor and equity curve analytics",
    "Import from exchanges and CSV",
    "P&L calendar and per-strategy breakdowns",
  ],
  offers: {
    "@type": "AggregateOffer",
    priceCurrency: "USD",
    lowPrice: PLANS_CONFIG.free.amount,
    highPrice: PLANS_CONFIG.lifetime.amount,
    offerCount: 4,
    offers: Object.values(PLANS_CONFIG).map((p) => ({
      "@type": "Offer",
      name: p.title,
      price: p.amount,
      priceCurrency: "USD",
      url: `${SITE_URL}/pricing`,
      availability: "https://schema.org/InStock",
    })),
  },
  publisher: { "@type": "Organization", name: "JournalX", url: SITE_URL },
};
const FAQ_LD = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQS.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
};

/* Signed-in visitors go to their dashboard before anything paints. */
const MEMBER_REDIRECT = "if(/(^|; )isVerified=yes/.test(document.cookie)){document.documentElement.style.visibility='hidden';location.replace('/dashboard')}";

export default function Home({ posts = [] }) {
  const router = useRouter();
  useEffect(() => {
    if (Cookies.get("isVerified") === "yes") router.replace("/dashboard");
  }, [router]);

  return (
    <>
      <Head>
        <title>{TITLE}</title>
        <script dangerouslySetInnerHTML={{ __html: MEMBER_REDIRECT }} />
        <meta name="description" content={DESC} />
        <meta name="keywords" content="trading journal, trading journal for funded traders, prop firm trading journal, funded account journal, FTMO journal, trading psychology app, trade journal app, trading journal software, trade analytics software, forex trading journal, futures trading journal, crypto trading journal, stock trading journal, options trading journal, trade analytics, risk management, drawdown tracker, R-multiple, win rate tracker, equity curve, journalx" />
        <meta name="author" content="JournalX" />
        <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1" />
        <link rel="canonical" href={SITE_URL} />
        <meta key="og:type" property="og:type" content="website" />
        <meta key="og:site_name" property="og:site_name" content="JournalX" />
        <meta key="og:title" property="og:title" content={TITLE} />
        <meta key="og:description" property="og:description" content={DESC} />
        <meta key="og:url" property="og:url" content={SITE_URL} />
        <meta key="og:image" property="og:image" content={`${SITE_URL}/assets/JournalX_Banner.png`} />
        <meta key="og:image:alt" property="og:image:alt" content="JournalX trading journal dashboard with trade analytics, equity curve and P&L calendar" />
        <meta key="og:image:width" property="og:image:width" content="1200" />
        <meta key="og:image:height" property="og:image:height" content="630" />
        <meta key="og:locale" property="og:locale" content="en_US" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={TITLE} />
        <meta name="twitter:description" content={DESC} />
        <meta name="twitter:image" content={`${SITE_URL}/assets/JournalX_Banner.png`} />
        <meta name="twitter:image:alt" content="JournalX trading journal dashboard with trade analytics" />
        <meta name="theme-color" content="#ffffff" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(APP_LD) }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(FAQ_LD) }} />
      </Head>

      <SiteShell>
        <section className={s.hero} aria-labelledby="hero-title">
          <div className={`st-wrap ${s.heroGrid}`}>
            <div className={s.heroText}>
              <h1 id="hero-title">The trading journal that finds your edge</h1>
              <p className={s.heroLead}>
                Keep it like a diary. Write down the trade and how it felt, and JournalX shows you what pays, what costs
                you, and the rule that turns red weeks around.
              </p>
              <div className={`st-actions ${s.heroCta}`}>
                <a className="st-btn st-btn--gold" href="/register">Start free</a>
                <a className="st-btn" href="/dashboard">Try the demo</a>
              </div>
              <p className={s.heroNote}>Free plan, no card needed.</p>
            </div>
            <Diary />
          </div>
        </section>
        <section className="st-sec st-soft" aria-labelledby="session-title">
          <div className="st-wrap">
            <div className="st-head">
              <h2 id="session-title">One morning, <Hl>four lessons</Hl></h2>
              <p className="st-lead">Every entry you write is sorted into what worked, what leaked and what to do tomorrow.</p>
            </div>
            <ReviewBoard />
          </div>
        </section>
        <How />
        <After />
        <Limit />
        <More />
        <Markets />
        <Brokers />
        <Compare />
        <section id="pricing" className="st-sec" aria-labelledby="pricing-title">
          <div className="st-wrap">
            <div className="st-head">
              <h2 id="pricing-title">Trading journal pricing, <Hl>no surprises</Hl></h2>
              <p className="st-lead">Start on the free plan. Upgrade when you need unlimited trades and your full history.</p>
            </div>
            <Pricing />
          </div>
        </section>
        <Guides posts={posts} />
        <Faq faqs={FAQS} />
        <Close />
      </SiteShell>
    </>
  );
}
Home.site = true;

/* Resolved at build time so the 1.5 MB article file never reaches the browser. */
export async function getStaticProps() {
  const posts = getAllPosts()
    .slice(0, 6)
    .map((p) => ({ slug: p.slug, title: p.title, category: p.category || "Trading", minutes: p.minutes || 3, date: p.date || "", when: fmtDate(p.date) }));
  return { props: { posts } };
}
