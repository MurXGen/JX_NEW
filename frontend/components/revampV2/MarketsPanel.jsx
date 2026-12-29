"use client";

/* Markets: which session is open and how you do in it, the symbols you trade
   most, then live heatmaps, calendar and news from TradingView. */

import { useEffect, useMemo, useRef, useState } from "react";
import { symbolTone, tone, useMoney } from "@/components/app/overviewParts";
import da from "@/components/app/Data.module.css";
import mk from "@/components/app/Markets.module.css";

function useTheme() {
  const read = () => (document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light");
  const [theme, setTheme] = useState(read);
  useEffect(() => {
    const seen = new MutationObserver(() => setTheme(read()));
    seen.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => seen.disconnect();
  }, []);
  return theme;
}

/* TradingView embed. The script is added when the box is about to scroll into
   view, so the page does not load every widget at once. */
function TVWidget({ script, config, height, label }) {
  const ref = useRef(null);
  const [near, setNear] = useState(false);
  const json = JSON.stringify({ width: "100%", height: "100%", locale: "en", ...config });

  useEffect(() => {
    if (near) return undefined;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) setNear(true); }, { rootMargin: "300px" });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [near]);

  useEffect(() => {
    const el = ref.current;
    if (!near || !el) return undefined;
    // stock and forex heatmaps need this inner box to draw into
    const inner = document.createElement("div");
    inner.className = "tradingview-widget-container__widget";
    inner.style.cssText = "width:100%;height:100%";
    const s = document.createElement("script");
    s.src = `https://s3.tradingview.com/external-embedding/embed-widget-${script}.js`;
    s.async = true;
    s.type = "text/javascript";
    s.innerHTML = json;
    el.replaceChildren(inner, s);
    return () => el.replaceChildren();
  }, [near, script, json]);

  return <div className={`tradingview-widget-container ${mk.tv}`} ref={ref} style={{ height }} role="group" aria-label={label} />;
}

/* ---------- sessions ---------- */

/* usual hours in each city's own clock, so daylight saving is always right */
const SESSIONS = [
  { name: "Sydney", tz: "Australia/Sydney", from: 7, to: 16, tone: "violet" },
  { name: "Tokyo", tz: "Asia/Tokyo", from: 9, to: 18, tone: "peach" },
  { name: "London", tz: "Europe/London", from: 8, to: 17, tone: "plan" },
  { name: "New York", tz: "America/New_York", from: 8, to: 17, tone: "gold" },
].map((s) => ({ ...s, clock: new Intl.DateTimeFormat("en-US", { timeZone: s.tz, weekday: "short", hour: "numeric", minute: "numeric", hourCycle: "h23" }) }));
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const cityTime = (s, date) => {
  const p = Object.fromEntries(s.clock.formatToParts(date).map((x) => [x.type, x.value]));
  return { h: Number(p.hour) + Number(p.minute) / 60, day: DAYS.indexOf(p.weekday) };
};
const inHours = (s, h) => h >= s.from && h < s.to;
const weekend = (day) => day === 0 || day === 6;

const left = (h) => {
  const min = Math.max(1, Math.round(h * 60));
  const [d, hh, mm] = [Math.floor(min / 1440), Math.floor((min % 1440) / 60), min % 60];
  return d ? `${d}d ${hh}h` : hh ? `${hh}h${mm ? ` ${mm}m` : ""}` : `${mm}m`;
};
const hhmm = (h) => {
  const min = ((Math.round(h * 60) % 1440) + 1440) % 1440;
  return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
};

function useNow(ms = 30000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

/* a session in the trader's own clock, with what happens next */
const liveSession = (s, now, mine) => {
  const { h, day } = cityTime(s, now);
  const open = !weekend(day) && inHours(s, h);
  let wait = open ? s.to - h : s.from - h;
  if (!open) {
    let d = day;
    if (wait <= 0) { wait += 24; d += 1; }
    while (weekend(d % 7)) { wait += 24; d += 1; }
  }
  const shift = mine - h;
  return { ...s, open, wait, start: s.from + shift, end: s.to + shift };
};
/* cut a window into pieces that do not run past midnight */
const pieces = (a, b) => {
  const [x, y] = [((a % 24) + 24) % 24, ((b % 24) + 24) % 24];
  return x < y ? [[x, y]] : [[x, 24], [0, y]].filter(([p, q]) => q > p);
};
const at = ([a, b]) => ({ left: `${(a / 24) * 100}%`, width: `${((b - a) / 24) * 100}%` });

function Sessions({ trades, money }) {
  const now = useNow();
  const mine = now.getHours() + now.getMinutes() / 60;
  const list = SESSIONS.map((s) => liveSession(s, now, mine));
  const stats = useMemo(() => SESSIONS.map((s) => {
    const own = trades.filter((t) => {
      const d = new Date(t.openTime || t.closeTime);
      return !Number.isNaN(d.getTime()) && inHours(s, cityTime(s, d).h);
    });
    return { n: own.length, net: own.reduce((a, t) => a + (Number(t.pnl) || 0), 0), wins: own.filter((t) => Number(t.pnl) > 0).length };
  }), [trades]);
  const best = stats.reduce((b, x, i) => (x.n >= 5 && x.net > 0 && (b < 0 || x.net > stats[b].net) ? i : b), -1);

  const open = list.filter((s) => s.open);
  const next = list.filter((s) => !s.open).sort((a, b) => a.wait - b.wait)[0];
  const [london, ny] = [list[2], list[3]];

  return (
    <section className={da.card} aria-labelledby="mk-sess">
      <div className={mk.lead}>
        <div>
          <h2 id="mk-sess" className={da.title}>
            {open.length ? `${open.map((s) => s.name).join(" and ")} ${open.length > 1 ? "are" : "is"} open` : "The main sessions are closed"}
          </h2>
          <p>{next ? `${next.name} opens in ${left(next.wait)}.` : ""} {!open.length && "Crypto trades all the time."}</p>
        </div>
        {best >= 0 && <p className={mk.best} data-tone="win">You make the most in {SESSIONS[best].name}: <b className="st-num">{money.short(stats[best].net, true)}</b></p>}
      </div>

      <div className={mk.day}>
        <div className={mk.hours} aria-hidden="true">
          {[0, 6, 12, 18, 24].map((h) => <span key={h} style={{ left: `${(h / 24) * 100}%` }}>{hhmm(h)}</span>)}
        </div>
        <ul>
          {list.map((s, i) => (
            <li key={s.name} data-tone={s.tone} data-open={s.open || undefined}>
              <div className={mk.name}>
                <b>{s.name}</b>
                <span>{s.open ? `Closes in ${left(s.wait)}` : `Opens in ${left(s.wait)}`}</span>
              </div>
              <div className={mk.track} role="img" aria-label={`${s.name}: ${hhmm(s.start)} to ${hhmm(s.end)} your time, ${s.open ? "open now" : "closed now"}`}>
                {pieces(s.start, s.end).map((p, _, all) => (
                  <i key={p[0]} className={mk.band} style={at(p)} data-cut={all.length > 1 ? (p[0] ? "end" : "start") : undefined}>
                    {p[1] - p[0] === Math.max(...all.map((x) => x[1] - x[0])) && <span>{hhmm(s.start)} to {hhmm(s.end)}</span>}
                  </i>
                ))}
                {pieces(ny.start, london.end).map((p) => <i key={`o${p[0]}`} className={mk.busy} style={at(p)} />)}
                <i className={mk.now} style={{ left: `${(mine / 24) * 100}%` }} />
              </div>
              <div className={mk.mine}>
                {stats[i].n ? <><b className={`st-num ${tone(stats[i].net)}`}>{money.short(stats[i].net, true)}</b><span>{stats[i].n} trades, {Math.round((stats[i].wins / stats[i].n) * 100)}% won</span></> : <span>No trades yet</span>}
              </div>
            </li>
          ))}
        </ul>
      </div>
      <p className={da.quiet}><i className={mk.key} aria-hidden="true" /> Striped: London and New York are both open, usually the busiest hours. Times are yours, and the line is now. Your result counts a trade in every session that was open when you entered.</p>
    </section>
  );
}

/* ---------- your symbols ---------- */

/* TradingView's free widgets cannot show CME futures, so those use the closest
   index or spot price. */
const FUTURES = { NQ: "FOREXCOM:NSXUSD", MNQ: "FOREXCOM:NSXUSD", ES: "FOREXCOM:SPXUSD", MES: "FOREXCOM:SPXUSD", YM: "FOREXCOM:DJI", RTY: "FOREXCOM:US2000", CL: "TVC:USOIL", GC: "OANDA:XAUUSD", NIFTY: "NSE:NIFTY", BANKNIFTY: "NSE:BANKNIFTY" };
const toTv = (sym) => {
  const s = (sym || "").toUpperCase().replace("/", "");
  if (FUTURES[s]) return FUTURES[s];
  if (s.endsWith("USDT") || s.endsWith("USDC")) return `BINANCE:${s}`;
  if (s.length === 6 && /(USD|EUR|GBP|JPY|AUD|NZD|CAD|CHF)$/.test(s)) return `OANDA:${s}`;
  if (/^[A-Z]{1,5}$/.test(s)) return s; // a plain stock ticker
  return null;
};

function YourSymbols({ trades, money, theme }) {
  const top = useMemo(() => {
    const m = new Map();
    trades.forEach((t) => {
      const s = t.symbol || t.ticker;
      if (!s) return;
      const x = m.get(s) || { symbol: s, n: 0, net: 0, wins: 0, longs: 0 };
      const pnl = Number(t.pnl) || 0;
      x.n += 1; x.net += pnl; x.wins += pnl > 0 ? 1 : 0;
      x.longs += String(t.direction).toLowerCase() === "long" ? 1 : 0;
      m.set(s, x);
    });
    return [...m.values()].sort((a, b) => b.n - a.n).slice(0, 4);
  }, [trades]);
  if (!top.length) return null;

  return (
    <section aria-labelledby="mk-yours" className={mk.block}>
      <h2 id="mk-yours" className={da.title}>What you trade most</h2>
      <ul className={mk.symbols}>
        {top.map((x) => {
          const long = Math.round((x.longs / x.n) * 100);
          const tv = toTv(x.symbol);
          return (
            <li key={x.symbol} data-tone={symbolTone(x.symbol)}>
              <div className={mk.symTop}><b>{x.symbol}</b><b className={`st-num ${tone(x.net)}`}>{money.short(x.net, true)}</b></div>
              <dl>
                <div><dt>Won</dt><dd>{Math.round((x.wins / x.n) * 100)}% of {x.n}</dd></div>
                <div><dt>Average trade</dt><dd>{money.short(x.net / x.n, true)}</dd></div>
                <div><dt>You go</dt><dd>{long === 50 ? "Both ways" : long > 50 ? `Long ${long}%` : `Short ${100 - long}%`}</dd></div>
              </dl>
              {tv && <div className={mk.quote}><TVWidget label={`Live price of ${x.symbol}`} script="single-quote" height={84} config={{ symbol: tv, isTransparent: true, colorTheme: theme }} /></div>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ---------- live widgets ---------- */

const HEAT = {
  crypto: ["Crypto", "crypto-coins-heatmap", { dataSource: "Crypto", blockSize: "market_cap_calc", blockColor: "change", symbolUrl: "", hasTopBar: false, isDataSetEnabled: false, isZoomEnabled: true, hasSymbolTooltip: true, isMonoSize: false }],
  stocks: ["Stocks", "stock-heatmap", { exchanges: [], dataSource: "SPX500", grouping: "sector", blockSize: "market_cap_basic", blockColor: "change", symbolUrl: "", hasTopBar: false, isDataSetEnabled: false, isZoomEnabled: true, hasSymbolTooltip: true, isMonoSize: false }],
  forex: ["Forex", "forex-heat-map", { currencies: ["EUR", "USD", "JPY", "GBP", "CHF", "AUD", "CAD", "INR"], isTransparent: true }],
};
const TAPE = [
  { proName: "BINANCE:BTCUSDT", title: "Bitcoin" },
  { proName: "BINANCE:ETHUSDT", title: "Ethereum" },
  { proName: "FOREXCOM:SPXUSD", title: "S&P 500" },
  { proName: "FOREXCOM:NSXUSD", title: "Nasdaq 100" },
  { proName: "OANDA:XAUUSD", title: "Gold" },
  { proName: "OANDA:EURUSD", title: "Euro" },
];

export default function MarketsPanel({ trades = [], currencySymbol = "$" }) {
  const theme = useTheme();
  const money = useMoney(currencySymbol);
  const [heat, setHeat] = useState("crypto");
  const [, script, config] = HEAT[heat];

  return (
    <div className={`st st-over ${da.root} ${mk.root}`}>
      <header>
        <h1>Markets</h1>
        <p>What is open, how you do in it, and what is moving.</p>
      </header>

      <Sessions trades={trades} money={money} />
      <YourSymbols trades={trades} money={money} theme={theme} />

      <section className={da.card} aria-labelledby="mk-heat">
        <div className={mk.cardTop}>
          <h2 id="mk-heat" className={da.title}>Moving right now</h2>
          <div className={da.seg} role="group" aria-label="Market">
            {Object.entries(HEAT).map(([id, [name]]) => <button key={id} type="button" aria-pressed={heat === id} onClick={() => setHeat(id)}>{name}</button>)}
          </div>
        </div>
        <div className={mk.tape}><TVWidget label="Live prices" script="ticker-tape" height={46} config={{ symbols: TAPE, showSymbolLogo: true, isTransparent: true, displayMode: "adaptive", colorTheme: theme }} /></div>
        <div className={mk.embed}><TVWidget key={heat} label={`${HEAT[heat][0]} heatmap`} script={script} height="100%" config={{ ...config, colorTheme: theme }} /></div>
      </section>

      <div className={mk.two}>
        <section className={da.card} aria-labelledby="mk-cal">
          <div>
            <h2 id="mk-cal" className={da.title}>Economic calendar</h2>
            <p className={da.quiet}>Events that can move prices, in your time.</p>
          </div>
          <div className={mk.embed} data-tall=""><TVWidget label="Economic calendar" script="events" height="100%" config={{ colorTheme: theme, isTransparent: true, importanceFilter: "0,1", countryFilter: "us,eu,gb,jp,in,cn" }} /></div>
        </section>
        <section className={da.card} aria-labelledby="mk-news">
          <div>
            <h2 id="mk-news" className={da.title}>News</h2>
            <p className={da.quiet}>Top stories across all markets.</p>
          </div>
          <div className={mk.embed} data-tall=""><TVWidget label="Market news" script="timeline" height="100%" config={{ feedMode: "all_symbols", displayMode: "regular", colorTheme: theme, isTransparent: true }} /></div>
        </section>
      </div>
      <p className={da.quiet}>Live prices, heatmaps, calendar and news come from TradingView.</p>
    </div>
  );
}
