/* Plan and payment history. Reads the saved copy first, then the server. */

import { isTrial } from "@/components/app/planState";
import { useEffect, useState } from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import AuthPage from "@/components/site/auth/AuthPage";
import { loginAndReturn } from "@/components/site/auth/next";
import { Page } from "@/components/authFlow/JournalParts";
import { Rows } from "@/components/payments/CheckoutWindow";
import { getFromIndexedDB, saveToIndexedDB } from "@/utils/indexedDB";
import s from "@/components/payments/Pay.module.css";

const STATUS = { paid: ["Paid", "win"], captured: ["Paid", "win"], failed: ["Failed", "loss"] };
const PERIOD = { monthly: "Monthly", yearly: "Yearly", lifetime: "Lifetime" };
const METHOD = { upi: "UPI", card: "Card", netbanking: "Net banking", crypto: "Crypto" };
const day = (d) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : null);
/* rupee orders are stored in paise */
const cost = (o) => (o.currency === "INR" ? `₹${(o.amount / 100).toLocaleString("en-IN")}` : `${o.amount} ${o.currency || ""}`);

function planRows(sub) {
  const plan = (sub?.plan || "free").toLowerCase();
  const on = sub?.status === "active" && plan !== "free";
  if (!on) return [["Plan", "Free"]];
  if (plan.includes("lifetime")) return [["Plan", "Lifetime"], ["Started", day(sub.startAt) || "Not recorded"], ["Renews", "Never"]];
  const ends = day(sub.cancelAt || sub.expiresAt);
  return [["Plan", isTrial(sub) ? "Pro, free week" : "Pro"], sub.startAt && ["Started", day(sub.startAt)], ends && [sub.type === "recurring" && !sub.cancelAt ? "Renews" : "Ends", ends]];
}

export default function Billing() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [state, setState] = useState("loading"); // loading | ready | saved

  useEffect(() => {
    let live = true;
    (async () => {
      const old = await getFromIndexedDB("user-data").catch(() => null);
      if (live && old) setUser(old);
      try {
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/auth/user-info`, { credentials: "include" });
        if (res.status === 401) { loginAndReturn(router); return; }
        const { userData } = await res.json();
        if (!userData) throw new Error("no user");
        if (live) { setUser(userData); setState("ready"); }
        saveToIndexedDB("user-data", userData);
      } catch { if (live) setState("saved"); }
    })();
    return () => { live = false; };
  }, [router]);

  const orders = [...(user?.orders || [])].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const lifetime = /lifetime/i.test(user?.subscription?.plan || "");
  return (
    <>
      <Head><title>Billing | JournalX</title><meta name="robots" content="noindex, nofollow" /></Head>
      <AuthPage
        roomy title="Your plan and payments"
        lead="Receipts for card, UPI and PayPal payments are sent to your email."
        aside={user ? (
          <Page title="Your plan" note="JournalX">
            <Rows items={planRows(user.subscription)} />
            <div className={s.planActs}>
              {!lifetime && <a className="st-btn st-btn--gold" href="/pricing">See plans</a>}
              <a className="st-btn" href="/dashboard">Back to my journal</a>
            </div>
          </Page>
        ) : <span />}
      >
        <div className={s.block}>
          {state === "saved" && <p className={s.note} data-tone="plan" role="status">We could not reach JournalX{user ? ", so this is the last saved copy." : ". Check your connection and reload the page."}</p>}
          <h2 className={s.sub}>Crypto and direct payments</h2>
          {!user && state === "loading" ? <p role="status" className={s.hold}>Loading your payments.</p> : orders.length === 0 ? (
            <p>No payments here yet.</p>
          ) : (
            <table className={s.orders}>
              <thead><tr><th scope="col">Plan</th><th scope="col">Amount</th><th scope="col">Date</th><th scope="col">Status</th></tr></thead>
              <tbody>
                {orders.map((o) => {
                  const [label, tone] = STATUS[o.status] || ["Being checked", "gold"];
                  return (
                    <tr key={o._id}>
                      <td><b>{o.meta?.planName || o.planId}</b><small>{PERIOD[o.period] || o.period}</small></td>
                      <td className="st-num"><b>{cost(o)}</b><small>{METHOD[o.method] || o.method}</small></td>
                      <td>{day(o.createdAt)}</td>
                      <td><span className={s.tag} data-tone={tone}>{label}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </AuthPage>
    </>
  );
}
Billing.site = true;
