/* Price cards. The landing links to /pricing; /pricing passes onPick to open
   checkout, so payment scripts never load on the landing. Prices come from
   utils/plans. */

import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { PLANS_FEATURES, buildPlansConfig, getUserCurrency, yearlySaving } from "@/utils/plans";
import s from "./Landing.module.css";

export function PlanCards({ plans, cycle, setCycle, onPick, fit, as: H = "h3" }) {
  const save = yearlySaving(plans);
  const cards = [
    { key: "free", name: "Free", price: plans.free.price, per: "forever", text: "Enough to build the habit.", cta: "Start free", href: "/register", list: PLANS_FEATURES.free },
    { key: "pro", name: "Pro", price: plans[cycle].price, per: cycle === "yearly" ? "a year" : "a month", text: "For traders who log every day. 7-day free trial.", cta: "Choose Pro", plan: cycle, list: PLANS_FEATURES.pro },
    { key: "life", name: "Lifetime", price: plans.lifetime.price, per: "once", text: "Pay one time and keep it.", cta: "Get Lifetime", plan: "lifetime", list: PLANS_FEATURES.lifetime },
  ];

  return (
    <>
      <div className={s.cycle} role="group" aria-label="Pro billing period">
        {[["yearly", `Yearly, save ${save}%`], ["monthly", "Monthly"]].map(([k, label]) => (
          <button key={k} type="button" aria-pressed={cycle === k} onClick={() => setCycle(k)}>{label}</button>
        ))}
      </div>
      <div className={s.plans}>
        {cards.map((c) => {
          const cls = `st-btn ${c.key === "pro" ? "st-btn--gold" : ""}`;
          return (
            <article key={c.key} className={s.plan} data-plan={c.key} data-fit={fit === c.key || undefined}>
              <H className={s.planName}>{c.name}{fit === c.key && <span className={s.fit}>Fits your trading</span>}</H>
              <p>{c.text}</p>
              <div className={s.price}><strong className="st-num">{c.price}</strong> {c.per}</div>
              {onPick && c.plan
                ? <button type="button" className={cls} onClick={() => onPick(c.plan)}>{c.cta}</button>
                : <a className={cls} href={c.href || "/pricing"}>{c.cta}</a>}
              <ul>{c.list.map((f) => <li key={f.text}><Check size={18} aria-hidden="true" />{f.text}</li>)}</ul>
            </article>
          );
        })}
      </div>
    </>
  );
}

export default function Pricing() {
  const [currency, setCurrency] = useState("USD");
  const [cycle, setCycle] = useState("yearly");
  useEffect(() => { setCurrency(getUserCurrency()); }, []);
  return <PlanCards plans={buildPlansConfig(currency)} cycle={cycle} setCycle={setCycle} />;
}
