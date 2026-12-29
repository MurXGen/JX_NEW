/* The one checkout window: choose a plan and a way to pay, Paddle's secure form,
   then the receipt. Used by /pricing, the dashboard and every plan-limit prompt.
   All payment logic is in useCheckout; this file only draws it. */

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, Bitcoin, Check, CreditCard, Wallet, X } from "lucide-react";
import { siteFonts } from "@/components/site/fonts";
import useModal from "@/components/site/useModal";
import { Page } from "@/components/authFlow/JournalParts";
import { Plain, Text } from "@/components/site/auth/parts";
import { celebrate } from "@/components/app/celebrate";
import { PLANS_FEATURES, buildPlansConfig, detectCurrencyByIP, getUserCurrency, perMonth, yearlySaving } from "@/utils/plans";
import PaddleLoader from "./PaddleLoader";
import { planState } from "@/components/app/planState";
import { getFromIndexedDB } from "@/utils/indexedDB";
import useCheckout, { paymentMethods } from "./useCheckout";
import StartHere from "./StartHere";
import s from "./Pay.module.css";

const ICONS = { card: CreditCard, paypal: Wallet, crypto: Bitcoin };
const PER = { monthly: "a month", yearly: "a year", lifetime: "once" };
const NAME = { monthly: "Monthly", yearly: "Yearly", lifetime: "Lifetime" };

export const money = (n, cur) => {
  if (n == null || !Number.isFinite(Number(n))) return "On your receipt";
  try { return new Intl.NumberFormat(cur === "INR" ? "en-IN" : "en-US", { style: "currency", currency: cur || "USD" }).format(Number(n)); }
  catch { return `${Number(n).toFixed(2)} ${cur || ""}`; }
};

export function Rows({ items }) {
  return <dl className={s.rows}>{items.filter(Boolean).map(([k, v, tone]) => <div key={k} data-row={tone}><dt>{k}</dt><dd className="st-num">{v}</dd></div>)}</dl>;
}

/* Paddle checks the code when its form opens, so nothing is promised here. */
function Promo({ co }) {
  const [draft, setDraft] = useState("");
  const [err, setErr] = useState("");
  if (co.promo) {
    return <p className={s.promoOn}><span><b>{co.promo}</b> will be checked at payment.</span> <Plain onClick={() => { co.setPromo(""); setDraft(""); }}>Remove</Plain></p>;
  }
  if (!co.promoOpen) return <Plain onClick={() => co.setPromoOpen(true)}>I have a promo code</Plain>;
  const apply = () => {
    const v = draft.trim();
    if (!/^[A-Z0-9_-]{3,32}$/.test(v)) { setErr("Codes are 3 to 32 letters or numbers"); return; }
    setErr("");
    co.setPromo(v);
  };
  return (
    <div className={s.promo}>
      <Text id="promo" label="Promo code" autoFocus autoComplete="off" autoCapitalize="characters" spellCheck={false} value={draft} error={err}
        onChange={(v) => { setDraft(v.toUpperCase()); setErr(""); }}
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); apply(); } }} />
      <button type="button" className="st-btn" onClick={apply}>Add</button>
    </div>
  );
}

function Choose({ co, plans, plan, setPlan, currency, aside, now }) {
  const crypto = co.method === "crypto";
  const notes = { yearly: `${perMonth(plans, "yearly")} a month`, monthly: "Cancel anytime", lifetime: "One payment, no renewals" };
  return (
    <div className={s.choose}>
      <div className={s.why}>
        {aside || (
          <Page title={plan === "lifetime" ? "Lifetime includes" : "Pro includes"} note="JournalX">
            <ul className={s.ticks}>{PLANS_FEATURES[plan === "lifetime" ? "lifetime" : "pro"].map((x) => <li key={x.text}><Check size={18} aria-hidden="true" />{x.text}</li>)}</ul>
          </Page>
        )}
      </div>
      <form className={s.pick} onSubmit={(e) => { e.preventDefault(); co.start(); }}>
        {now?.trial && now.daysLeft > 0 && <p className={s.note} data-tone="plan">Your free Pro runs until <b>{now.until}</b>. A paid plan starts the day you pay, so the free days left are not added to it.</p>}
        <fieldset className={s.set}>
          <legend>Plan</legend>
          {["yearly", "monthly", "lifetime"].map((k) => (
            <label key={k} className={s.opt}>
              <input type="radio" name="jx-plan" value={k} checked={plan === k} onChange={() => setPlan(k)} />
              <span><b>{NAME[k]}{k === "yearly" && <em className={s.save} data-tone="win">Save {yearlySaving(plans)}%</em>}</b><small>{notes[k]}</small></span>
              <span className={s.price}><b className="st-num">{plans[k].price}</b><small>{PER[k]}</small></span>
            </label>
          ))}
        </fieldset>
        <fieldset className={s.set}>
          <legend>Pay with</legend>
          {paymentMethods(currency).map((m) => {
            const Icon = ICONS[m.id];
            return (
              <label key={m.id} className={s.opt}>
                <input type="radio" name="jx-method" value={m.id} checked={co.method === m.id} onChange={() => co.setMethod(m.id)} />
                <span><b>{m.title}</b><small>{m.desc}</small></span>
                <Icon size={22} aria-hidden="true" />
              </label>
            );
          })}
        </fieldset>
        {!crypto && <Promo co={co} />}
        {co.error && <p className={s.note} data-tone="loss" role="alert">{co.error}</p>}
        <div className={s.go}>
          <button type="submit" className="st-btn st-btn--gold" disabled={co.busy} aria-busy={co.busy || undefined}>
            {co.busy ? "Opening checkout" : crypto ? `Pay ${plans[plan].amount} USDT` : `Continue, ${plans[plan].price} ${PER[plan]}`}
          </button>
        </div>
        <p className={s.fine}>
          {crypto ? "Crypto is priced in US dollars and does not renew." : "You see the exact amount, with any tax, before you pay."} Refunds follow our <a className="st-link" href="/refund-policy" target="_blank" rel="noreferrer">refund policy</a>.
        </p>
      </form>
    </div>
  );
}

function PayForm({ co, plans, plan }) {
  return (
    <div className={s.pay}>
      <div>
        <Plain onClick={co.back}><ArrowLeft size={18} aria-hidden="true" /> Change plan or payment</Plain>
        {/* Paddle mounts its card, UPI and PayPal form in here. It stays white in
            both themes: its dark version is hard to read. */}
        <div className={s.frame}><div className="jx-paddle-frame" /></div>
      </div>
      <Page title="Your order" note="JournalX">
        <Rows items={[["Plan", plan === "lifetime" ? "Lifetime" : `Pro, ${NAME[plan].toLowerCase()}`], ["Price", `${plans[plan].price} ${PER[plan]}`, "total"]]} />
        <p className={s.fine}>The payment form shows the final amount with tax and any discount.</p>
      </Page>
    </div>
  );
}

function Paid({ co }) {
  const { phase, receipt: r, goDashboard } = co;
  const life = r?.planKey === "lifetime";
  const name = life ? "Lifetime" : "Pro";
  const period = r?.interval === "year" ? "yearly" : "monthly";
  const on = phase === "active";
  useEffect(() => { if (on) celebrate(); }, [on]); // when the plan is really on, not before
  return (
    <div className={s.paid}>
      <div>
        <ol className={s.wait} aria-live="polite">
          <li data-state="done"><b>Payment received</b>We are emailing your receipt.</li>
          <li data-state={on ? "done" : "now"}><b>{on ? `${name} is on` : `Switching ${name} on`}</b>
            {on ? "Unlimited trades and your full history are open." : phase === "slow" ? "This is taking longer than usual. You will not be charged again, and your dashboard keeps checking." : "This usually takes a few seconds."}
          </li>
        </ol>
        {on ? <StartHere plan={life ? "lifetime" : "pro"} /> : null}
        <button type="button" className={`st-btn ${on || phase === "slow" ? "st-btn--gold" : ""}`} onClick={goDashboard}>Go to my dashboard</button>
      </div>
      <Page title="Receipt" note="JournalX">
        <Rows items={[
          ["Plan", life ? "Lifetime" : `Pro, ${period}`],
          r?.subtotal != null && ["Subtotal", money(r.subtotal, r.currency)],
          r?.discount > 0 && [r.code ? `Discount (${r.code})` : "Discount", `-${money(r.discount, r.currency)}`, "save"],
          r?.tax > 0 && ["Tax", money(r.tax, r.currency)],
          ["Paid", money(r?.total, r?.currency), "total"],
        ]} />
        <p className={s.fine}>{life ? "One payment, no renewals." : `Renews ${period}. Cancel in Settings.`}</p>
      </Page>
    </div>
  );
}

export default function CheckoutWindow({ open, onClose, title = "Upgrade to Pro", lead, aside, currency: known, initialPlan = "yearly", loginRedirect }) {
  const root = useRef(null);
  const heading = useRef(null);
  const [mounted, setMounted] = useState(false);
  const [guess, setGuess] = useState("USD");
  const [plan, setPlan] = useState(initialPlan);
  const currency = known || guess;
  const plans = buildPlansConfig(currency);
  const [now, setNow] = useState(null); // the plan they are on
  const co = useCheckout({ open, plans, planKey: plan, loginRedirect });
  // once paid, closing goes to the dashboard: the page behind still shows the old plan
  const close = co.view === "success" ? co.goDashboard : onClose;
  useModal(root, open && mounted, close);

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!open) return undefined;
    setPlan(NAME[initialPlan] ? initialPlan : "yearly");
    getFromIndexedDB("user-data").then((u) => setNow(planState(u?.subscription))).catch(() => {});
    if (known) return undefined;
    setGuess(getUserCurrency());
    let live = true;
    detectCurrencyByIP().then((c) => { if (live && c) setGuess(c); }).catch(() => {});
    return () => { live = false; };
  }, [open, initialPlan, known]);
  useEffect(() => {
    if (!open || !mounted) return;
    root.current?.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [open, mounted, co.view]);

  if (!open || !mounted) return null;
  const head = co.view === "checkout" ? "Pay securely" : co.view === "success" ? (co.phase !== "active" ? "Payment complete" : plan === "lifetime" ? "Pro is yours for good" : "You are on JournalX Pro") : title;
  return createPortal(
    /* a stray click beside the window must not drop a half-finished payment */
    <div className={`st st-over ${siteFonts} ${s.scrim}`} onMouseDown={(e) => { if (e.target === e.currentTarget && co.view === "select") onClose?.(); }}>
      <PaddleLoader />
      <div className={s.win} ref={root} role="dialog" aria-modal="true" aria-labelledby="jx-pay-title">
        <div className={s.head}>
          <div>
            <h2 id="jx-pay-title" ref={heading} tabIndex={-1}>{head}</h2>
            {co.view === "select" && lead && <p>{lead}</p>}
          </div>
          <button type="button" className={s.x} onClick={close} aria-label="Close"><X size={22} aria-hidden="true" /></button>
        </div>
        {co.view === "checkout" ? <PayForm co={co} plans={plans} plan={plan} />
          : co.view === "success" ? <Paid co={co} />
          : <Choose co={co} plans={plans} plan={plan} setPlan={setPlan} currency={currency} aside={aside} now={now} />}
      </div>
    </div>,
    document.body,
  );
}
