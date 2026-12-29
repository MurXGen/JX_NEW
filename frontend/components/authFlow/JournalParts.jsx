/* Journal fields and the journal page preview, shared by the first-run setup
   and the create / edit journal page. */

import { ChevronDown } from "lucide-react";
import { getCurrencySymbol } from "@/utils/currencySymbol";
import { Text, formCss as s } from "@/components/site/auth/parts";
import f from "./FirstRun.module.css";

const CURRENCIES = ["USD", "INR", "EUR", "GBP", "JPY", "USDT"];

export const cleanNumber = (v) => v.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1");
export const symbolOf = (currency) => getCurrencySymbol(currency) || "";

export function cash(v, sym, signed) {
  const n = Number(v) || 0;
  const abs = Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${n < 0 ? "-" : signed && n > 0 ? "+" : ""}${sym}${abs}`;
}
export const toneOf = (n) => (n > 0 ? "up" : n < 0 ? "down" : "");

export function JournalFields({ name, onName, currency, onCurrency, balance, onBalance, at }) {
  return (
    <>
      <Text id="journal-name" label="Journal name" maxLength={40} placeholder="Personal account" autoComplete="off" value={name} onChange={onName} error={at("name")} />
      <div className={s.two}>
        <div>
          <div className={s.label}><label htmlFor="journal-currency">Currency</label></div>
          <div className={s.box}>
            <select id="journal-currency" className={s.input} value={currency} onChange={(e) => onCurrency(e.target.value)}>
              {CURRENCIES.map((c) => <option key={c} value={c}>{c} ({symbolOf(c)})</option>)}
            </select>
            <ChevronDown size={18} aria-hidden="true" />
          </div>
        </div>
        <Text id="journal-balance" label="Starting balance" inputMode="decimal" autoComplete="off" placeholder="0.00" value={balance} onChange={(v) => onBalance(cleanNumber(v))} error={at("balance")} />
      </div>
    </>
  );
}

/* gold cover, white page: the same journal the landing page shows */
export function Page({ title, note, children }) {
  return (
    <div className={f.cover}>
      <div className={f.page}>
        <div className={f.pageHead}><b>{title}</b><span>{note}</span></div>
        {children}
      </div>
    </div>
  );
}

export function Facts({ items }) {
  return <dl className={f.facts}>{items.map(([k, v, n]) => <div key={k}><dt>{k}</dt><dd className={`st-num ${toneOf(n)}`}>{v}</dd></div>)}</dl>;
}

export function JournalPreview({ name, note, currency, balance }) {
  return (
    <Page title={name.trim() || "Your journal"} note={note}>
      <p className={f.small}>Starting balance</p>
      <p className={`${f.big} st-num`}>{cash(balance, symbolOf(currency))}</p>
      <div className={f.start}><i aria-hidden="true" /><span>Your equity curve starts here</span></div>
      <Facts items={[["Trades", "0"], ["Win rate", "None yet"], ["Net result", "None yet"]]} />
    </Page>
  );
}
