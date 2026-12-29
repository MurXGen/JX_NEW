/* Shown after a confirmed crypto payment. Points to what Pro opens up. */

import { useEffect, useState } from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import Cookies from "js-cookie";
import AuthPage from "@/components/site/auth/AuthPage";
import { formCss as f } from "@/components/site/auth/parts";
import { loginAndReturn } from "@/components/site/auth/next";
import { Page } from "@/components/authFlow/JournalParts";
import { Rows } from "@/components/payments/CheckoutWindow";
import { celebrate, markJustUpgraded } from "@/components/app/celebrate";
import StartHere from "@/components/payments/StartHere";
import s from "@/components/payments/Pay.module.css";
import { trackPurchase } from "@/utils/gtag";

export default function PaymentSuccess() {
  const router = useRouter();
  const [o, setO] = useState(null);

  useEffect(() => {
    if (Cookies.get("isVerified") !== "yes") { loginAndReturn(router); return; }
    const q = new URLSearchParams(window.location.search);
    const id = q.get("orderId");
    const life = q.get("isLifetime") === "true";
    const plan = q.get("planName") || "Pro";
    const amount = q.get("amount");
    setO({ id, life, amount, crypto: (q.get("method") || "crypto") === "crypto", plan: life ? "Lifetime" : `${plan}, ${q.get("period") || "monthly"}` });
    trackPurchase({ plan, value: amount || "0", currency: "USD", id: id || undefined }); // counted once per order
    markJustUpgraded(life ? "lifetime" : "pro");
    celebrate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <Head><title>Payment complete | JournalX</title><meta name="robots" content="noindex, nofollow" /></Head>
      <AuthPage
        title={o ? "Your payment is confirmed" : "Opening your receipt"}
        lead={o ? `${o.life ? "Lifetime" : "Pro"} is on. Here is what to do first.` : undefined}
        aside={o ? (
          <Page title="Receipt" note="JournalX">
            <Rows items={[["Plan", o.plan], ["Paid with", o.crypto ? "USDT" : "Card"], o.id && ["Order", o.id], o.amount && ["Paid", `${o.amount}${o.crypto ? " USDT" : ""}`, "total"]]} />
          </Page>
        ) : <span />}
      >
        {!o && <div className={s.hold} />}
        {o && (
          <div className={f.form}>
            <StartHere plan={o.life ? "lifetime" : "pro"} />
            <a className="st-btn st-btn--gold" href="/dashboard">Go to my dashboard</a>
            <a className="st-btn" href="/billings">See my payments</a>
          </div>
        )}
      </AuthPage>
    </>
  );
}
PaymentSuccess.site = true;
