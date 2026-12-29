"use client";

/* Settings, Plan: what the trader is on, how much of it is used, and how to
   change it. */

import { useEffect, useMemo, useState } from "react";
import Cookies from "js-cookie";
import s from "@/components/app/Settings.module.css";
import DowngradePlan from "./DowngradePlan";
import { daysText, planIsOn, planState } from "@/components/app/planState";
import { getPlanRules } from "@/utils/planRestrictions";
import { getFromIndexedDB } from "@/utils/indexedDB";

const sameMonth = (d) => {
  const x = new Date(d);
  const now = new Date();
  return x.getFullYear() === now.getFullYear() && x.getMonth() === now.getMonth();
};
const day = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" }) : null);

function Use({ label, used, limit, note }) {
  const open = limit === Infinity || limit == null;
  const pct = open ? 0 : Math.min(100, limit ? (used / limit) * 100 : 100);
  return (
    <div data-tone={!open && pct >= 80 ? "peach" : "plan"}>
      <dt>{label}</dt>
      <dd className="st-num">{open ? "Unlimited" : `${used} of ${limit}`}</dd>
      {!open && <i style={{ "--at": `${pct}%` }} aria-hidden="true" />}
      {note && <dt>{note}</dt>}
    </div>
  );
}

export default function PlanLimitsCard() {
  const [userData, setUserData] = useState(null);
  useEffect(() => {
    const load = async () => {
      try { setUserData(await getFromIndexedDB("user-data")); } catch {}
    };
    load();
    window.addEventListener("jx-sub-changed", load);
    return () => window.removeEventListener("jx-sub-changed", load);
  }, []);

  const { limits, name, active, used, sub } = useMemo(() => {
    const sub = userData?.subscription || {};
    const plan = (sub.plan || "free").toLowerCase();
    const active = planIsOn(sub) && !(sub.expiresAt && new Date(sub.expiresAt) < new Date());
    const id = Cookies.get("accountId");
    const trades = (userData?.trades || []).filter((t) => !id || t.accountId === id);
    return {
      limits: getPlanRules(userData).limits,
      name: active && plan.includes("lifetime") ? "Lifetime" : active && plan.includes("pro") ? "Pro" : "Free",
      active, sub,
      used: {
        trades: trades.filter((t) => t.openTime && sameMonth(t.openTime) && t.tradeStatus !== "running").length,
        journals: (userData?.accounts || []).length,
        charts: trades.filter((t) => {
          const when = t.chartAnnotatedAt || (t.tvChart ? t.updatedAt || t.createdAt : null);
          return when && sameMonth(when);
        }).length,
      },
    };
  }, [userData]);

  const until = day(sub.expiresAt);
  const state = planState(sub);
  const trial = state.trial && state.daysLeft > 0;
  const days = active && sub.expiresAt ? Math.ceil((new Date(sub.expiresAt).getTime() - Date.now()) / 864e5) : null;
  const line = name === "Lifetime" ? "Yours for good. Nothing more to pay."
    : trial ? `Your free week, until ${until}. ${daysText(days)} left, and no card to cancel.`
    : name === "Pro" ? (until ? `Paid until ${until}${days >= 0 ? `, ${days} day${days === 1 ? "" : "s"} left` : ""}.` : "Active.")
    : until && !active ? `Your last plan ended on ${until}.` : "Free, for as long as you like.";

  const mail = `mailto:support@journalx.app?subject=${encodeURIComponent("JournalX billing help")}&body=${encodeURIComponent(
    `Hi JournalX team,\n\nI need help with a payment:\n\n• What happened: \n• Amount and date: \n• How I paid: \n• Transaction ID: \n• Plan shown in the app: ${name}\n• My account email: \n\nThanks,`,
  )}`;

  return (
    <div className={s.sec}>
      <div className={s.plan} data-tone={name === "Free" ? "none" : "gold"}>
        <div>
          <b>{trial ? "Pro, free for 7 days" : name}</b>
          <p>{line}</p>
        </div>
        {name === "Free" && <a href="/pricing" className="st-btn st-btn--sm st-btn--gold">See plans</a>}
        {trial && <a href="/pricing" className="st-btn st-btn--sm st-btn--gold">Keep Pro</a>}
        {name === "Pro" && !trial && <a href="/pricing?plan=lifetime" className="st-btn st-btn--sm">Get Lifetime</a>}
      </div>

      <dl className={s.use}>
        <Use label="Trades this month" used={used.trades} limit={limits.tradeLimitPerMonth} />
        <Use label="Journals" used={used.journals} limit={limits.accountLimit} />
        <Use label="Charts marked this month" used={used.charts} limit={limits.chartLogLimitPerMonth} />
        <div data-tone="plan"><dt>Screenshots</dt><dd>{limits.imagesPerTrade === Infinity ? "Unlimited" : `${limits.imagesPerTrade} a trade`}</dd></div>
      </dl>

      <ul className={s.rows}>
        {name === "Pro" && !trial && <DowngradePlan sub={sub} />}
        <li>
          <div><b>Something wrong with a payment?</b><small>Paid but the plan has not changed, or a payment failed: write to us.</small></div>
          <a href={mail} className="st-link">Email us</a>
        </li>
      </ul>
    </div>
  );
}
