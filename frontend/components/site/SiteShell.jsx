/* White site chrome shared by every public page: top strip, sticky header with
   menus, footer. Set `Page.site = true` on a page that uses it so _app skips
   the dashboard providers and the legacy fonts. */

import { useEffect, useRef, useState } from "react";
import Cookies from "js-cookie";
import { ChevronDown, Menu, Moon, Sun, X } from "lucide-react";
import { siteFonts } from "./fonts";
import { applyTheme, getTheme } from "@/utils/theme";
import s from "./Site.module.css";

export const MARKETS = [
  ["Prop firm", "/prop-firm-trading-journal", "Stay inside daily and trailing drawdown"],
  ["Futures", "/futures-trading-journal", "Contracts, sessions and tick values"],
  ["Forex", "/forex-trading-journal", "Pairs, lots and London or New York"],
  ["Stocks", "/stock-trading-journal", "Shares, swings and day trades"],
  ["Options", "/options-trading-journal", "Calls, puts and premium"],
  ["Crypto", "/crypto-trading-journal", "Spot and perpetuals, any pair"],
];

const MENUS = [
  { label: "Product", items: [
    ["All features", "/features", "Everything the journal does"],
    ["How it works", "/#how", "Log, tag, review"],
    ["Loss limit tracking", "/#limit", "Know how much room is left today"],
    ["Brokers and import", "/#brokers", "Bring in the trades you already have"],
  ] },
  { label: "Markets", items: MARKETS },
  { label: "Resources", items: [
    ["Blog", "/blogs", "Risk, psychology and strategy guides"],
    ["Free calculators", "/tools", "Position size, R-multiple, risk of ruin"],
    ["Questions", "/#faq", "Short answers before you sign up"],
  ] },
];

const FOOT = [
  ["Product", [["Features", "/features"], ["Pricing", "/pricing"], ["Refer a trader", "/refer"], ["Log in", "/login"], ["Start free", "/register"]]],
  ["Markets", MARKETS.map(([l, h]) => [`${l} journal`, h])],
  ["Resources", [["Blog", "/blogs"], ["Position size calculator", "/tools/position-size-calculator"], ["R-multiple calculator", "/tools/r-multiple-calculator"], ["P&L calculator", "/tools/pnl-calculator"], ["Breakeven win rate", "/tools/breakeven-win-rate-calculator"], ["Risk of ruin", "/tools/risk-of-ruin-calculator"]]],
  ["Company", [["Contact", "/contact"], ["Privacy policy", "/privacy-policy"], ["Terms of service", "/terms-services"], ["Refund policy", "/refund-policy"], ["Risk disclaimer", "/risk-disclaimer"], ["Cookie policy", "/cookie-policy"]]],
];

export function Logo() {
  return <a href="/" className={s.logo} aria-label="JournalX home">Journal<span>X</span></a>;
}

export function ThemeButton() {
  return (
    <button type="button" className={s.theme} aria-label="Switch between light and dark" onClick={() => applyTheme(getTheme() === "dark" ? "light" : "dark")}>
      <Moon size={20} className={s.moon} aria-hidden="true" /><Sun size={20} className={s.sun} aria-hidden="true" />
    </button>
  );
}

export function SiteHeader() {
  const [menu, setMenu] = useState(null);
  const [sheet, setSheet] = useState(false);
  const [member, setMember] = useState(false);
  const nav = useRef(null);

  useEffect(() => { setMember(Cookies.get("isVerified") === "yes"); }, []);

  useEffect(() => {
    if (!menu && !sheet) return undefined;
    const out = (e) => { if (!nav.current?.contains(e.target)) setMenu(null); };
    const esc = (e) => { if (e.key === "Escape") { setMenu(null); setSheet(false); } };
    document.addEventListener("pointerdown", out);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", out);
      document.removeEventListener("keydown", esc);
    };
  }, [menu, sheet]);

  return (
    <>
      <div className={s.strip} role="region" aria-label="Quick links">
        <div className="st-wrap">
          <span><span className={s.stripLong}>How big should your next position be? </span><a className="st-link" href="/tools/position-size-calculator">Try the position size calculator</a></span>
          <a className={s.stripRight} href="/contact">Contact</a>
        </div>
      </div>
      <header className={s.header}>
        <div className={`st-wrap ${s.bar}`}>
          <Logo />
          <nav className={s.nav} aria-label="Main" ref={nav}>
            {MENUS.map((m) => (
              <div className={s.menu} key={m.label}>
                <button type="button" className={s.menuBtn} aria-expanded={menu === m.label} aria-controls={`menu-${m.label}`} onClick={() => setMenu(menu === m.label ? null : m.label)}>
                  {m.label} <ChevronDown size={16} aria-hidden="true" />
                </button>
                <div className={s.panel} id={`menu-${m.label}`} hidden={menu !== m.label}>
                  {m.items.map(([label, href, sub]) => (
                    <a key={href} href={href} onClick={() => setMenu(null)}><b>{label}</b>{sub}</a>
                  ))}
                </div>
              </div>
            ))}
            <a href="/pricing">Pricing</a>
          </nav>
          <ThemeButton />
          <div className={s.cta}>
            {member ? (
              <a href="/dashboard" className="st-btn st-btn--gold st-btn--sm">Open my journal</a>
            ) : (
              <>
                <a href="/login" className={s.login}>Log in</a>
                <a href="/dashboard" className="st-btn st-btn--sm">Try the demo</a>
                <a href="/register" className="st-btn st-btn--gold st-btn--sm">Start free</a>
              </>
            )}
          </div>
          <button type="button" className={s.burger} aria-label={sheet ? "Close menu" : "Open menu"} aria-expanded={sheet} aria-controls="site-sheet" onClick={() => setSheet(!sheet)}>
            {sheet ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
          </button>
        </div>
        {sheet && (
          <nav id="site-sheet" className={s.sheet} aria-label="Mobile">
            <div className="st-wrap">
              {[["Features", "/features"], ["Pricing", "/pricing"], ["Blog", "/blogs"], ["Free calculators", "/tools"], ["Questions", "/#faq"]].map(([l, h]) => (
                <a key={h} href={h} onClick={() => setSheet(false)}>{l}</a>
              ))}
              <span>Markets</span>
              {MARKETS.map(([l, h]) => <a key={h} href={h}>{l}</a>)}
              <div className={s.sheetCta}>
                <a className="st-btn" href={member ? "/dashboard" : "/login"}>{member ? "My journal" : "Log in"}</a>
                <a className="st-btn st-btn--gold" href="/register">Start free</a>
              </div>
            </div>
          </nav>
        )}
      </header>
    </>
  );
}

export function SiteFooter() {
  return (
    <footer className={s.foot}>
      <div className="st-wrap">
        <div className={s.cols}>
          <div className={s.brand}>
            <Logo />
            <p>The trading journal that turns your trade history into rules you can follow.</p>
          </div>
          {FOOT.map(([head, links]) => (
            <div key={head}>
              <span className={s.colHead}>{head}</span>
              <ul>{links.map(([l, h]) => <li key={h}><a href={h}>{l}</a></li>)}</ul>
            </div>
          ))}
        </div>
        <div className={s.legal}>
          <span suppressHydrationWarning>© {new Date().getFullYear()} JournalX. All rights reserved.</span>
          <p>JournalX is a journaling tool, not a broker or adviser. Trading involves risk of loss.</p>
        </div>
      </div>
    </footer>
  );
}

export default function SiteShell({ children }) {
  return (
    <div className={`st ${siteFonts}`}>
      <SiteHeader />
      <main>{children}</main>
      <SiteFooter />
    </div>
  );
}
