/* Dev-only walkthrough of the first-run onboarding with mock data.
   No API calls. Returns 404 in production builds. */
import { useState } from "react";
import Head from "next/head";
import { planState } from "@/components/app/planState";
import FirstRunFlow from "@/components/authFlow/FirstRunFlow";

export async function getStaticProps() {
  if (process.env.NODE_ENV === "production") return { notFound: true };
  return { props: {} };
}

const ACCOUNT = { _id: "demo-journal", name: "Default Journal", currency: "USD", startingBalance: { amount: 0 } };

export default function OnboardingDemo() {
  const [step, setStep] = useState("journal");
  const [account, setAccount] = useState(ACCOUNT);
  const [trades, setTrades] = useState([]);
  const [done, setDone] = useState(false);

  return (
    <div className="st" style={{ minHeight: "100vh", display: "grid", placeItems: "center" }}>
      <Head><title>Onboarding demo</title><meta name="robots" content="noindex" /></Head>
      {done && (
        <div style={{ textAlign: "center" }}>
          <p>Onboarding finished, the user lands on the dashboard.</p>
          <button type="button" onClick={() => { setDone(false); setTrades([]); setAccount(ACCOUNT); setStep("journal"); }}
            className="st-btn">
            Replay demo
          </button>
        </div>
      )}
      <FirstRunFlow
        demo
        open={!done}
        step={step}
        account={account}
        trades={trades}
        plan={planState({ plan: "pro", status: "active", type: "one-time", startAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 7 * 864e5).toISOString() })}
        onStepChange={setStep}
        onTradeLogged={(trade) => setTrades((prev) => [...prev, trade])}
        onJournalSaved={async ({ name, currency, balance }) => setAccount((a) => ({ ...a, name, currency, startingBalance: { amount: balance } }))}
        onFinish={() => setDone(true)}
      />
    </div>
  );
}
OnboardingDemo.site = true;
