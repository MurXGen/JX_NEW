/* Static landing sections. All copy is in the server-rendered HTML. */

import { ArrowRight, Check, Minus, Plus } from "lucide-react";
import { MARKETS } from "../SiteShell";
import { CalArt, HoursArt, MarkArt, RowsArt } from "../Art";
import LossLimit from "./LossLimit";
import s from "./Landing.module.css";

export const Hl = ({ children, tone }) => <span className="st-hl" style={tone ? { "--hl": tone } : undefined}>{children}</span>;

/* ---------- How it works ---------- */
export function How() {
  return (
    <section id="how" className="st-sec" aria-labelledby="how-title">
      <div className="st-wrap">
        <div className="st-head"><h2 id="how-title">How the trading journal <Hl>works</Hl></h2></div>
        <ol className={s.steps}>
          <li className={s.step} data-tone="plan">
            <span className={s.tab} aria-hidden="true">1</span>
            <div className={s.stepBody}>
              <h3>Log the trade</h3>
              <p>Type the result, fill in the full ticket, or mark entry and exit on a chart. The quick log takes about ten seconds.</p>
              <div className={s.paper}>
                <b className={s.paperTitle}>Quick log</b>
                <dl className={s.ticket}>
                  <div><dt>Symbol</dt><dd>EUR/USD</dd></div>
                  <div><dt>Side</dt><dd><span className={s.side}>Long</span></dd></div>
                  <div><dt>Risk</dt><dd className="st-num">$100</dd></div>
                  <div><dt>Result</dt><dd className="up st-num">+$180</dd></div>
                </dl>
              </div>
            </div>
          </li>
          <li className={s.step} data-tone="loss">
            <span className={s.tab} aria-hidden="true">2</span>
            <div className={s.stepBody}>
              <h3>Tag why you took it</h3>
              <p>Pick the setup, how you felt and any mistake. Attach the chart so you can see it again later.</p>
              <div className={s.paper}>
                <b className={s.paperTitle}>Your reasons</b>
                <dl className={s.tags}>
                  <div><dt>Setup</dt><dd><span data-tone="win">Breakout</span><span>Pullback</span></dd></div>
                  <div><dt>Feeling</dt><dd><span data-tone="plan">Calm</span><span>Rushed</span><span>Bored</span></dd></div>
                  <div><dt>Mistake</dt><dd><span data-tone="loss">Moved my stop</span><span>FOMO</span></dd></div>
                </dl>
              </div>
            </div>
          </li>
          <li className={s.step} data-tone="gold">
            <span className={s.tab} aria-hidden="true">3</span>
            <div className={s.stepBody}>
              <h3>Read the review</h3>
              <p>See which setups pay, which habits cost you, and what to change before the next session.</p>
              <div className={s.paper}>
                <b className={s.paperTitle}>This week</b>
                <ul className={s.finds}>
                  <li data-tone="win"><span>Best setup</span><b>Breakouts made +$540</b></li>
                  <li data-tone="loss"><span>Biggest leak</span><b>Moved stops cost $310</b></li>
                  <li data-tone="plan"><span>Next week</span><b>Set the stop, then leave it</b></li>
                </ul>
              </div>
            </div>
          </li>
        </ol>
        <p className={s.foot}>The examples on this page use sample data.</p>
      </div>
    </section>
  );
}

/* ---------- Calendar + numbers ---------- */
/* 58% wins, 1.4R average win, 1R average loss */
const NUMBERS = [
  ["Win rate", "58%", "The share of your trades that closed in profit."],
  ["Profit factor", "1.93", "Money won divided by money lost. Above 1 means you are profitable."],
  ["Expectancy", "+0.39R", "What an average trade earns for every dollar you risk."],
  ["Max drawdown", "4.1%", "The deepest drop from a peak, which is what prop firms measure."],
];

export function After() {
  return (
    <section className="st-sec st-soft" aria-labelledby="after-title">
      <div className="st-wrap">
        <div className="st-head st-axis">
          <h2 id="after-title">Trading analytics after <Hl>every trade</Hl></h2>
          <p className="st-lead">Your calendar, your numbers and your equity curve update as soon as a trade is saved.</p>
        </div>
        <div className={s.after}>
          <article className={s.calCard}>
            <h3>A P&amp;L calendar</h3>
            <p>Spot the bad days before they turn into a bad month.</p>
            <CalArt />
          </article>
          <article className={s.numCard}>
            <h3>Numbers you can act on</h3>
            <p>No formulas to build and nothing to maintain.</p>
            <dl className={s.paper}>
              {NUMBERS.map(([k, v, d]) => (
                <div key={k} className={s.num}><dt>{k}</dt><dd className={`${s.numV} st-num`}>{v}</dd><dd className={s.numD}>{d}</dd></div>
              ))}
            </dl>
          </article>
        </div>
      </div>
    </section>
  );
}

/* ---------- Daily limit ---------- */
export function Limit() {
  return (
    <section id="limit" className={`st-sec ${s.limit}`} aria-labelledby="limit-title">
      <div className={`st-wrap ${s.limitGrid}`}>
        <div>
          <h2 id="limit-title">Know your room before <Hl tone="#fff">the next trade</Hl></h2>
          <p className="st-lead">Most blown accounts are one bad day, not one bad strategy. JournalX keeps your daily and trailing drawdown next to your trades.</p>
          <ul className={s.checks}>
            {[
              ["Your own account", "Set a daily limit and stick to it."],
              ["A funded account", "Track the rules set by firms such as FTMO, Topstep and Apex."],
              ["Every trade", "A discipline score shows when you broke your own plan."],
            ].map(([a, b]) => (
              <li key={a}><div><b>{a}</b><span>{b}</span></div><i aria-hidden="true"><Check size={18} strokeWidth={2.6} /></i></li>
            ))}
          </ul>
          <a className="st-link" href="/prop-firm-trading-journal">See the prop firm trading journal</a>
        </div>
        <LossLimit />
      </div>
    </section>
  );
}

/* ---------- More features ---------- */
export function More() {
  return (
    <section className="st-sec" aria-labelledby="more-title">
      <div className="st-wrap">
        <div className="st-head st-axis">
          <h2 id="more-title">Find the habit behind <Hl>the result</Hl></h2>
          <p className="st-lead">Trading psychology is easier to fix when it has a number next to it.</p>
        </div>
        <div className={s.more}>
          <article data-tone="loss">
            <header><h3>Trading psychology</h3><p>See what each feeling costs you.</p></header>
            <div className={s.art}><RowsArt title="Result by feeling" rows={[["Calm", "+$1,120"], ["Rushed", "-$340"], ["Revenge", "-$615"]]} /></div>
          </article>
          <article data-tone="gold">
            <header><h3>Chart logging</h3><p>Mark entry, stop and target on the chart itself.</p></header>
            <div className={s.art}><MarkArt /></div>
          </article>
          <article data-tone="win">
            <header><h3>Strategy breakdown</h3><p>Compare setups side by side and drop the ones that lose.</p></header>
            <div className={s.art}><RowsArt title="Average R by setup" rows={[["Opening range", "+0.62R", "31 trades"], ["Pullback", "+0.28R", "44 trades"], ["Reversal", "-0.35R", "19 trades"]]} /></div>
          </article>
          <article data-tone="plan">
            <header><h3>Session timing</h3><p>Learn which hours pay and which ones you should sit out.</p></header>
            <div className={s.art}><HoursArt /></div>
          </article>
        </div>
        <div className={s.center}><a className="st-btn" href="/features">See all features</a></div>
      </div>
    </section>
  );
}

/* ---------- Markets ---------- */
const TICKETS = {
  "Prop firm": ["Daily limit", "42% used"], Futures: ["ES, 2 contracts", "+$375"], Forex: ["GBP/JPY, 0.5 lot", "-$64"],
  Stocks: ["NVDA, 40 shares", "+$212"], Options: ["SPY call, 3 contracts", "+$186"], Crypto: ["SOL perpetual, 5x", "-$48"],
};

export function Markets() {
  return (
    <section className="st-sec st-soft" aria-labelledby="markets-title">
      <div className="st-wrap">
        <div className="st-head">
          <h2 id="markets-title">A trading journal for <Hl>your market</Hl></h2>
          <p className="st-lead">Log any instrument in any currency. Price precision adjusts for you, from forex pips to small coins.</p>
        </div>
        <ul className={s.markets}>
          {MARKETS.map(([label, href, sub]) => {
            const [a, b] = TICKETS[label];
            return (
              <li key={href}>
                <a href={href}>
                  <h3>{label} trading journal</h3>
                  <p>{sub}.</p>
                  <span className={s.tick}><span>{a}</span><b className={`st-num ${b.startsWith("+") ? "up" : b.startsWith("-") ? "down" : ""}`}>{b}</b></span>
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/* ---------- Brokers ---------- */
const BROKERS = [
  ["Stocks and options", ["Interactive Brokers", "Thinkorswim", "Charles Schwab", "E*TRADE", "Webull", "Robinhood", "Fidelity", "Tastytrade"]],
  ["Futures", ["NinjaTrader", "Tradovate", "AMP Futures"]],
  ["Forex and CFDs", ["MetaTrader 4", "MetaTrader 5", "cTrader", "OANDA", "IG"]],
  ["Crypto", ["Binance", "Bybit", "Coinbase", "Kraken", "OKX"]],
];

export function Brokers() {
  return (
    <section id="brokers" className="st-sec" aria-labelledby="brokers-title">
      <div className={`st-wrap ${s.brokers}`}>
        <div>
          <h2 id="brokers-title">Bring the trades <Hl>you already have</Hl></h2>
          <p className="st-lead">Export a CSV from your broker or platform and upload it. Binance futures can sync with a read-only key, which cannot place trades or withdraw funds.</p>
          <a className="st-btn" href="/register">Import my trades</a>
        </div>
        <div className={s.brokerList}>
          {BROKERS.map(([g, items]) => (
            <div key={g}><h3>{g}</h3><ul>{items.map((i) => <li key={i}>{i}</li>)}</ul></div>
          ))}
          <p className={s.fine}>Names are trademarks of their owners. JournalX is not affiliated with them.</p>
        </div>
      </div>
    </section>
  );
}

/* ---------- Spreadsheet comparison ---------- */
const COMPARE = [
  ["Time to log a trade", "About 10 seconds", "Minutes"],
  ["Win rate, profit factor and R-multiple", true, "Build the formulas"],
  ["Equity curve and P&L calendar", true, "Build the charts"],
  ["Screenshots and marked charts", true, "Paste links"],
  ["Daily and trailing drawdown", true, "Update by hand"],
  ["Emotion and mistake analytics", true, false],
  ["Discipline score on every trade", true, false],
];

export function Compare() {
  const cell = (v) => (v === true ? <><Check size={20} strokeWidth={2.6} className="up" aria-hidden="true" /><span className="st-sr">Yes</span></> : v === false ? <><Minus size={20} aria-hidden="true" /><span className="st-sr">No</span></> : v);
  return (
    <section className="st-sec st-soft" aria-labelledby="compare-title">
      <div className="st-wrap">
        <div className="st-head"><h2 id="compare-title">Trading journal or <Hl>spreadsheet?</Hl></h2></div>
        <div className={s.tableBox}>
          <table className={s.table}>
            <thead><tr><td /><th scope="col">JournalX</th><th scope="col">Spreadsheet</th></tr></thead>
            <tbody>{COMPARE.map(([l, a, b]) => <tr key={l}><th scope="row">{l}</th><td>{cell(a)}</td><td>{cell(b)}</td></tr>)}</tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

/* ---------- Guides ---------- */
export function Guides({ posts }) {
  if (!posts.length) return null;
  return (
    <section className="st-sec st-soft" aria-labelledby="guides-title">
      <div className="st-wrap">
        <div className={s.guidesHead}>
          <h2 id="guides-title">Trading guides worth <Hl>your time</Hl></h2>
          <a className="st-btn" href="/blogs">Read the blog</a>
        </div>
        <ul className={s.guides}>
          {posts.map((p) => (
            <li key={p.slug}><a href={`/blogs/${p.slug}`}>
              <span>{p.category}, {p.minutes} min read</span>
              <h3>{p.title}</h3>
              <time dateTime={p.date}>{p.when}</time>
            </a></li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ---------- FAQ ---------- */
export function Faq({ faqs, title = <>Questions traders <Hl>ask first</Hl></> }) {
  return (
    <section id="faq" className="st-sec" aria-labelledby="faq-title">
      <div className={`st-wrap ${s.faq}`}>
        <div>
          <h2 id="faq-title">{title}</h2>
          <p>Something else on your mind? <a className="st-link" href="/contact">Write to us</a></p>
        </div>
        <div>
          {faqs.map(([q, a], i) => (
            <details key={q} open={i === 0}>
              <summary><h3>{q}</h3><Plus size={22} aria-hidden="true" /></summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------- Closing ---------- */
const RISE = [[30, 20], [38, 26, 1], [44, 34], [70, 30], [64, 24, 1], [92, 44], [118, 40], [108, 26, 1], [140, 48], [168, 44]];

export function Close({
  title = <>Journal your next trade, <Hl tone="#fff">not your next hundred</Hl></>,
  text = "Free plan, no card. Log one trade today and read your first review tonight.",
  href = "/register",
  second = ["Try the demo", "/dashboard"],
}) {
  return (
    <section className={s.close} aria-labelledby="close-title">
      <div className={`st-wrap ${s.closeGrid}`}>
        <div>
          <h2 id="close-title">{title}</h2>
          <p className="st-lead">{text}</p>
          <div className="st-actions">
            <a className={`st-btn ${s.inkBtn}`} href={href}>Start free <ArrowRight size={18} aria-hidden="true" /></a>
            <a className="st-btn" href={second[1]}>{second[0]}</a>
          </div>
        </div>
        <svg viewBox="0 0 420 240" className={s.rise} aria-hidden="true">
          {RISE.map(([b, h, down], i) => (
            <g key={i} className={down ? s.cDown : s.cUp}>
              <rect x={i * 42 + 18.5} width="3" y={240 - b - h - 14} height={h + 28} />
              <rect x={i * 42 + 6} width="28" y={240 - b - h} height={h} rx="2" />
            </g>
          ))}
        </svg>
      </div>
    </section>
  );
}
