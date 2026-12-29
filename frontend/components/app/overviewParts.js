/* Shared by the Overview tabs: money formatting, colours and dates. */
import { useMemo } from "react";

export const toneId = (n) => (n > 0 ? "up" : n < 0 ? "down" : "flat");
export const tone = (n) => (n > 0 ? "up" : n < 0 ? "down" : ""); // .st .up / .st .down

/* one colour per market, so a trader's symbols are easy to pick out:
   metals gold, crypto violet, currency pairs blue, stocks and indices peach */
const CASH = "USD|EUR|GBP|JPY|AUD|NZD|CAD|CHF|INR|SGD|ZAR|MXN|HKD|SEK|NOK|TRY";
const FOREX = new RegExp(`^(${CASH})(${CASH})$`);
export function symbolTone(symbol) {
  const s = String(symbol || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (/^(XAU|XAG|XPT|XPD|GOLD|SILVER|GC|SI|MGC)/.test(s)) return "gold";
  if (FOREX.test(s)) return "plan";
  if (/(USDT|USDC|PERP)$/.test(s) || /^(BTC|ETH|SOL|XRP|BNB|ADA|DOGE|AVAX|LINK|LTC|DOT|TRX|SUI|TON)/.test(s)) return "violet";
  return "peach";
}

export function useMoney(sym) {
  return useMemo(() => {
    const sign = (n, signed) => (n < 0 ? "−\u2060" : signed && n > 0 ? "+" : "");
    const full = (v, signed = false) => {
      const n = Number(v) || 0;
      return `${sign(n, signed)}${sym}${Math.abs(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    };
    const short = (v, signed = false) => {
      const n = Number(v) || 0;
      const a = Math.abs(n);
      const body = a >= 1e6 ? `${(a / 1e6).toFixed(2)}M` : a >= 1e4 ? `${(a / 1e3).toFixed(1)}k` : a.toLocaleString(undefined, { maximumFractionDigits: 0 });
      return `${sign(n, signed)}${sym}${body}`;
    };
    return { full, short };
  }, [sym]);
}

export const dayMonth = (ts) => new Date(ts).toLocaleDateString(undefined, { day: "numeric", month: "short" });

export const ago = (ts) => {
  const s = Math.max(0, (Date.now() - ts) / 1000);
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  if (s < 86400 * 7) { const d = Math.round(s / 86400); return `${d} day${d === 1 ? "" : "s"} ago`; }
  return dayMonth(ts);
};
