/* One line on the Overview when a paid plan is ending or has ended; hiding it
   lasts a day. On Free and in the free week there is a badge in the top bar instead (phones; on a
   computer the sidebar shows it). */

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { TRIAL_DAYS, daysText } from "./planState";
import s from "./Shell.module.css";

export default function PlanNotice({ state, onUpgrade }) {
  const [hidden, setHidden] = useState(true);
  const key = `jx-plan-banner-${state?.kind}${state?.trial ? "-trial" : ""}`;
  useEffect(() => {
    try { setHidden(Date.now() - Number(localStorage.getItem(key) || 0) < 864e5); } catch { setHidden(false); }
  }, [key]);
  if (!state?.show || state.kind === "free" || state.kind === "trial" || hidden) return null;
  const hide = () => {
    try { localStorage.setItem(key, String(Date.now())); } catch {}
    setHidden(true);
  };
  return (
    <div className={s.plan} data-tone="gold">
      <p>
        <b>{state.title}.</b>
        {state.sub}
      </p>
      <button type="button" className={`st-link ${s.go}`} onClick={onUpgrade}>{state.trial ? "Keep Pro" : "Renew now"}</button>
      <button type="button" className={s.close} aria-label="Hide for a day" onClick={hide}><X size={18} aria-hidden="true" /></button>
    </div>
  );
}

/* A payment that is not confirmed yet. It cannot be hidden: money is involved. */
export function PendingNotice({ wait }) {
  const crypto = wait.how === "crypto";
  return (
    <div className={s.plan} data-tone="plan" role="status">
      <p>
        <b>{crypto ? "We are checking your USDT transfer." : "Payment received, switching your plan on."}</b>
        {crypto ? "Your plan starts as soon as it is confirmed." : "You will not be charged again."}
      </p>
      {crypto && <a className={`st-link ${s.go}`} style={{ display: "inline-flex", alignItems: "center" }} href={`/cryptobillingpage?period=${encodeURIComponent(wait.period)}`}>See the order</a>}
      <button type="button" className={`st-link ${s.go}`} onClick={wait.check} disabled={wait.busy}>{wait.busy ? "Checking" : "Check now"}</button>
    </div>
  );
}

/* "20/20 Upgrade": the ring fills as the month's free trades are used */
export function UpgradeBadge({ card, onUpgrade }) {
  if (card?.kind === "trial") {
    return (
      <button type="button" className={s.badge} onClick={onUpgrade}>
        <svg viewBox="0 0 36 36" aria-hidden="true">
          <circle cx="18" cy="18" r="15" />
          <circle data-fill="" cx="18" cy="18" r="15" pathLength="100" strokeDasharray={`${Math.min(100, (card.daysLeft / TRIAL_DAYS) * 100)} 100`} transform="rotate(-90 18 18)" />
        </svg>
        <span>{daysText(card.daysLeft)} <span className="st-sr">of free Pro left. </span></span>
        <b>Keep Pro</b>
      </button>
    );
  }
  if (!card?.limit) return null;
  const used = Math.min(card.used, card.limit);
  return (
    <button type="button" className={s.badge} onClick={onUpgrade}>
      <svg viewBox="0 0 36 36" aria-hidden="true">
        <circle cx="18" cy="18" r="15" />
        {used > 0 && <circle data-fill="" cx="18" cy="18" r="15" pathLength="100" strokeDasharray={`${(used / card.limit) * 100} 100`} transform="rotate(-90 18 18)" />}
      </svg>
      <span>{used}/{card.limit} <span className="st-sr">free trades used this month. </span></span>
      <b>Upgrade</b>
    </button>
  );
}
