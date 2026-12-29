/* /pricing: plan cards with checkout, a plan finder, the full comparison and
   pricing questions. Checkout itself is the shared usePlanCheckout flow; its
   scripts load only for signed-in visitors, who are the only ones who can pay. */

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { createPortal } from "react-dom";
import Cookies from "js-cookie";
import { Check, Minus, Plus } from "lucide-react";
import SiteShell from "@/components/site/SiteShell";
import SiteHead, { SITE_URL, crumbLd, faqLd } from "@/components/site/SiteHead";
import PageHero from "@/components/site/PageHero";
import { PlanCards } from "@/components/site/landing/Pricing";
import { Close, Faq, Hl } from "@/components/site/landing/Sections";
import { usePlanCheckout } from "@/components/payments/usePlanCheckout";
import { PLANS_CONFIG, PLANS_FEATURES, priceNum } from "@/utils/plans";
import l from "@/components/site/landing/Landing.module.css";
import s from "@/components/site/Page.module.css";

const PaddleLoader = dynamic(() => import("@/components/payments/PaddleLoader"), { ssr: false });
const PaymentModal = dynamic(() => import("@/components/payments/PaymentModal"), { ssr: false });

const TITLE = "Trading Journal Pricing: Free, Pro & Lifetime Plans | JournalX";
const DESC =
  "JournalX trading journal pricing. Start free, then unlock unlimited trades, advanced analytics and full history with Pro monthly, yearly or lifetime. 7-day free trial of Pro, no card.";
const KEYWORDS = "trading journal pricing, journalx pricing, trading journal price, free trading journal, trading journal subscription, lifetime trading journal";

const list = (arr) => arr.map((f) => f.text).join(", ");

const PRICING_FAQS = [
  ["Is there a free plan?", `Yes. The free plan is free forever with no card required and includes ${list(PLANS_FEATURES.free)}.`],
  ["What do I get with Pro?", `Pro includes ${list(PLANS_FEATURES.pro)}. You can pay monthly or yearly; yearly costs less per month.`],
  ["How does the 7-day free trial work?", "Every new account starts with 7 days of Pro, free and without a card, so you can try Pro analytics on your own trades. After that you stay on the free plan unless you choose to pay."],
  ["Can I cancel anytime?", "Yes. Monthly and yearly plans can be cancelled at any time and you keep access until the end of the period you paid for."],
  ["What is included in Lifetime?", `Lifetime is a one-time payment and includes ${list(PLANS_FEATURES.lifetime)}.`],
  ["Which payment methods do you accept?", "Cards and PayPal through our secure checkout, plus crypto. UPI is available for payments in India."],
  ["Why are prices shown in my currency?", "JournalX shows prices in INR for visitors in India and in USD everywhere else, based on your location."],
  ["Do you offer refunds?", "Refunds follow the JournalX refund policy, which you can read on the refund policy page linked in the footer."],
];

const OFFERS_LD = {
  "@context": "https://schema.org",
  "@type": "Product",
  name: "JournalX Pro trading journal",
  description: "JournalX trading journal with advanced analytics, unlimited trades, risk and psychology tracking.",
  brand: { "@type": "Brand", name: "JournalX" },
  offers: ["monthly", "yearly", "lifetime"].map((k) => ({
    "@type": "Offer",
    name: PLANS_CONFIG[k].title,
    price: PLANS_CONFIG[k].amount,
    priceCurrency: PLANS_CONFIG[k].currency,
    url: `${SITE_URL}/pricing`,
    availability: "https://schema.org/InStock",
  })),
};

const FREE_TRADES = 20;
const PRO_ACCOUNTS = 3;

/* Feature, free, pro, lifetime. true = included. */
const ROWS = [
  ["Trades per month", "20", "Unlimited", "Unlimited"],
  ["Journals or accounts", "1", "3", "3"],
  ["Chart logging", "5 a month", "Unlimited", "Unlimited"],
  ["Analytics", "Basic charts", "Advanced", "Advanced"],
  ["Trade history", "30 days", "Full", "Full"],
  ["Screenshots per trade", "4, up to 10MB", true, true],
  ["Priority support", false, false, true],
  ["Early beta access", false, false, true],
  ["Lifetime updates", false, false, true],
];

const cell = (v) => (v === true ? <><Check size={20} strokeWidth={2.6} className="up" aria-hidden="true" /><span className="st-sr">Included</span></> : v === false ? <><Minus size={20} aria-hidden="true" /><span className="st-sr">Not included</span></> : v);

export default function Pricing() {
  const { plans, currency, isModalOpen, selectedPlan, handlePlanClick, closeModal } = usePlanCheckout({ loginRedirect: "/pricing" });
  const [cycle, setCycle] = useState("yearly");
  const [trades, setTrades] = useState(60);
  const [accounts, setAccounts] = useState(1);
  const [touched, setTouched] = useState(false);
  const [canPay, setCanPay] = useState(false);
  /* _ptxn: a payment link that Paddle opens on this page */
  useEffect(() => { setCanPay(Cookies.get("isVerified") === "yes" || window.location.search.includes("_ptxn")); }, []);

  const free = trades <= FREE_TRADES && accounts === 1;
  const sym = plans.monthly.price.replace(/[\d.,\s]/g, "");
  const perMonth = cycle === "yearly" ? priceNum(plans.yearly.price) / 12 : priceNum(plans.monthly.price);
  const move = (set) => (v) => { setTouched(true); set(v); };

  return (
    <>
      <SiteHead title={TITLE} desc={DESC} keywords={KEYWORDS} path="/pricing" ld={[OFFERS_LD, faqLd(PRICING_FAQS), crumbLd([["Pricing", "/pricing"]])]} />
      <SiteShell>
        <PageHero
          crumbs={[["Pricing"]]}
          title="Trading journal pricing that pays for itself"
          lead="Start with the free trading journal and upgrade when you are ready. Pro unlocks unlimited trades, advanced analytics and full history, with a 7-day free trial for every new account."
        />
        <section className={s.plansSec} aria-label="Plans">
          <div className="st-wrap">
            <PlanCards as="h2" plans={plans} cycle={cycle} setCycle={setCycle} onPick={handlePlanClick} fit={touched ? (free ? "free" : "pro") : undefined} />
            <ul className={s.pay}>
              {["Encrypted checkout", "Cancel anytime", "Cards, PayPal and crypto", `Prices in ${currency}`].map((x, i) => <li key={i}><Check size={18} aria-hidden="true" />{x}</li>)}
            </ul>
          </div>
        </section>

        <section className={`st-sec ${l.limit}`} aria-labelledby="finder-title">
          <div className={`st-wrap ${s.finder}`}>
            <div>
              <h2 id="finder-title">Not sure? <Hl tone="#fff">Count your trades</Hl></h2>
              <p className="st-lead">The free plan holds {FREE_TRADES} trades a month in one journal. Set your own numbers and see which plan covers them.</p>
            </div>
            <div className={s.knobs}>
              <label className={l.slider} style={{ marginTop: 0 }} htmlFor="pf-trades">
                <span>Trades a month <b className="st-num">{trades >= 200 ? "200+" : trades}</b></span>
                <input id="pf-trades" type="range" min="0" max="200" step="5" value={trades} onChange={(e) => move(setTrades)(Number(e.target.value))} />
              </label>
              <div className={s.ends}><span>0</span><span>200+</span></div>
              <div className={s.step}>
                <span>Trading accounts</span>
                <div>
                  <button type="button" aria-label="Fewer accounts" disabled={accounts <= 1} onClick={() => move(setAccounts)(accounts - 1)}><Minus size={18} aria-hidden="true" /></button>
                  <b className="st-num" aria-live="polite">{accounts}</b>
                  <button type="button" aria-label="More accounts" disabled={accounts >= 5} onClick={() => move(setAccounts)(accounts + 1)}><Plus size={18} aria-hidden="true" /></button>
                </div>
              </div>
              <div className={s.answer} aria-live="polite">
                <b>{free ? "Free is enough" : cycle === "yearly" ? "Pro, billed yearly" : "Pro, billed monthly"}</b>
                {free
                  ? `${trades} trades a month fits inside the free limit of ${FREE_TRADES}.`
                  : trades > 0 ? `About ${sym}${(perMonth / trades).toFixed(2)} for each trade you log.` : `Pro covers up to ${PRO_ACCOUNTS} accounts.`}
                {accounts > PRO_ACCOUNTS && <> Pro includes {PRO_ACCOUNTS} accounts, so <a className="st-link" href="/contact">write to us</a> about more.</>}
              </div>
            </div>
          </div>
        </section>

        <section className="st-sec" aria-labelledby="compare-title">
          <div className="st-wrap">
            <div className="st-head"><h2 id="compare-title">Compare <Hl>every plan</Hl></h2></div>
            <div className={l.tableBox}>
              <table className={`${l.table} ${s.planTable}`}>
                <caption className="st-sr">JournalX trading journal plan comparison</caption>
                <thead><tr><td /><th scope="col">Free</th><th scope="col">Pro</th><th scope="col">Lifetime</th></tr></thead>
                <tbody>{ROWS.map(([label, ...v]) => <tr key={label}><th scope="row">{label}</th>{v.map((x, i) => <td key={i}>{cell(x)}</td>)}</tr>)}</tbody>
              </table>
            </div>
          </div>
        </section>
        <Faq faqs={PRICING_FAQS} title={<>Pricing questions, <Hl>answered</Hl></>} />
        <Close title={<>Start your trading journal <Hl tone="#fff">free</Hl></>} text="No card required. Upgrade to Pro whenever you are ready, with a 7-day free trial." second={["See all features", "/features"]} />
      </SiteShell>
      {canPay && <PaddleLoader />}
      {isModalOpen && selectedPlan && createPortal(
        <PaymentModal isOpen={isModalOpen} onClose={closeModal} currency={currency} initialPlan={selectedPlan} loginRedirect="/pricing" />,
        document.body,
      )}
    </>
  );
}
Pricing.site = true;
