/* Dashboard upgrade pieces (plan wording is in planState.js):
   - UpgradedToast: once, right after an upgrade.
   - UpgradeModal: the shared checkout window beside the trader's own numbers. */

import { ruleStatusOf } from "@/utils/tradeRules";
import { useMemo, useState } from "react";
import CheckoutWindow from "@/components/payments/CheckoutWindow";
import { Facts, Page } from "@/components/authFlow/JournalParts";
import ToastCard from "@/components/ui/ToastCard";
import p from "@/components/payments/Pay.module.css";

export function UpgradedToast({ plan = "pro", onClose }) {
  return (
    <ToastCard type="success" life={9000} title={plan === "lifetime" ? "Lifetime is active" : "You are on Pro now"} onClose={onClose}>
      Unlimited trades, full history and advanced analytics are open.
    </ToastCard>
  );
}

const DAY = 864e5;
const when = (t) => new Date(t.closeTime || t.openTime).getTime();
const sum = (list) => list.reduce((a, t) => a + Number(t.pnl), 0);

/* Last 30 days, or everything when that is too little to say much. */
function ownNumbers(trades) {
  const closed = trades.filter((t) => Number.isFinite(Number(t.pnl)) && (t.closeTime || t.openTime));
  let used = closed.filter((t) => when(t) >= Date.now() - 30 * DAY);
  const recent = used.length >= 5;
  if (!recent) used = closed;
  const losses = used.filter((t) => Number(t.pnl) < 0);
  if (used.length < 3 || !losses.length) return null;
  const times = used.map(when);
  const months = recent ? 1 : Math.max(1, (Math.max(...times) - Math.min(...times)) / (30 * DAY));
  const broken = losses.filter((t) => ruleStatusOf(t) === "no");
  return { recent, net: sum(used), lost: -sum(losses) / months, broken: -sum(broken), brokenN: broken.length };
}

function Worth({ v, sym }) {
  const [cut, setCut] = useState(20);
  const cash = (n) => `${sym}${Math.abs(n).toLocaleString("en-US", { maximumFractionDigits: Math.abs(n) < 100 ? 2 : 0 })}`;
  return (
    <Page title="Your journal" note={v.recent ? "Last 30 days" : "All your trades"}>
      <Facts items={[["Net result", `${v.net < 0 ? "-" : "+"}${cash(v.net)}`, v.net], ["Lost a month", cash(v.lost), -1]]} />
      <div className={p.cut} role="group" aria-label="Cut losses by">
        <span>If reviewing cut those losses by</span>
        {[10, 20, 30].map((c) => <button key={c} type="button" aria-pressed={cut === c} onClick={() => setCut(c)}>{c}%</button>)}
      </div>
      <p className={p.worth} data-tone="win" aria-live="polite"><b className="st-num">{cash((v.lost * cut) / 100)}</b> kept each month</p>
      {v.brokenN > 0 && <p className={p.leak}><b className="down">{cash(v.broken)}</b> went on {v.brokenN} {v.brokenN === 1 ? "trade" : "trades"} where you broke your own rules.</p>}
      <p className={p.fine}>An estimate from your own trades, not a promise of returns.</p>
    </Page>
  );
}

export default function UpgradeModal({ open, onClose, trades = [], currencySymbol = "$", state, reason = null }) {
  const v = useMemo(() => (open ? ownNumbers(trades) : null), [open, trades]);
  const ending = ["trial", "expiring", "expired"].includes(state?.kind);
  return (
    <CheckoutWindow
      open={open}
      onClose={onClose}
      loginRedirect="/dashboard"
      title={reason?.title || (ending ? state.title : "Upgrade to Pro")}
      lead={reason?.sub || (ending ? state.sub : "Unlimited trades, your full history and the analytics that show what costs you money.")}
      aside={v ? <Worth v={v} sym={currencySymbol} /> : undefined}
    />
  );
}
