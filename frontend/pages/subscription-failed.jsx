/* A payment we could not confirm. */

import { useEffect, useState } from "react";
import Head from "next/head";
import AuthPage from "@/components/site/auth/AuthPage";
import { formCss as f } from "@/components/site/auth/parts";
import { Page } from "@/components/authFlow/JournalParts";
import s from "@/components/payments/Pay.module.css";

const REASONS = ["The transfer is not confirmed on the network yet", "It was sent on a different network", "Less than the full amount arrived", "The network is busy and the transfer is slow"];

export default function PaymentFailed() {
  const [back, setBack] = useState(false);
  useEffect(() => { setBack(window.history.length > 1); }, []);
  return (
    <>
      <Head><title>Payment not confirmed | JournalX</title><meta name="robots" content="noindex, nofollow" /></Head>
      <AuthPage
        title="We could not confirm your payment"
        lead="If you already sent it, do not pay again. Write to us with your order details and we will look for it."
        aside={<Page title="What may have happened" note="Crypto"><ul className={s.leaks}>{REASONS.map((r) => <li key={r}>{r}</li>)}</ul></Page>}
      >
        <div className={f.form}>
          <a className="st-btn st-btn--gold" href="mailto:support@journalx.app?subject=Payment%20not%20confirmed">Email support</a>
          {back && <button type="button" className="st-btn" onClick={() => window.history.back()}>Go back and try again</button>}
          <a className="st-btn" href="/pricing">See plans</a>
        </div>
      </AuthPage>
    </>
  );
}
PaymentFailed.site = true;
