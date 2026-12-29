"use client";

/* Checkout logic shared by in-dashboard upgrade surfaces that show the plan,
   payment method and Paddle form in ONE window (no second modal on top).
     card / PayPal → Paddle inline checkout mounted into `.jx-paddle-frame`
     crypto        → /cryptobillingpage
   After Paddle's checkout.completed the window shows the success screen:
     phase "activating" → waiting for the server to apply the plan
     phase "active"     → plan confirmed; the trader picks what to do next
     phase "slow"       → not confirmed yet after 45s; the dashboard keeps asking
   Someone on the free week already has an active Pro plan, so "active" alone
   proves nothing: the plan has to differ from what it was before paying.
   `receipt` carries the price breakdown Paddle reported (incl. coupon).
   Drawn by CheckoutWindow. */

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/router";
import { saveToIndexedDB } from "@/utils/indexedDB";
import { markJustUpgraded } from "@/components/app/celebrate";
import { planSig } from "@/components/app/planState";
import { clearPlanPending, fetchPlanUser, markPlanPending, planApplied } from "@/components/app/planWatch";

const API = process.env.NEXT_PUBLIC_API_URL;

export function paymentMethods(currency) {
  const inr = currency === "INR";
  return [
    { id: "card", title: inr ? "UPI and cards" : "Card", desc: inr ? "UPI autopay, Visa, Mastercard, Amex" : "Visa, Mastercard, Amex and more" },
    { id: "paypal", title: "PayPal", desc: "Pay from your PayPal account" },
    { id: "crypto", title: "Crypto (USDT)", desc: "Tron, BNB, Solana, TON and more" },
  ];
}

/* Paddle.js checkout.completed data → a plain receipt. Totals in event data
   are in major units (e.g. 29.99). */
function toReceipt(data, meta) {
  if (!data) return null;
  const num = (v) => (v == null || v === "" ? null : Number(v));
  const t = data.totals || {};
  const item = data.items?.[0] || {};
  return {
    txnId: data.transaction_id || data.id || null,
    currency: data.currency_code || "USD",
    planKey: meta?.key || null,
    planName: meta?.name || item.product?.name || "Pro",
    subtotal: num(t.subtotal),
    discount: num(t.discount) || 0,
    tax: num(t.tax) || 0,
    total: num(t.total),
    code: data.discount?.code || meta?.promo || null,
    interval: item.billing_cycle?.interval || (meta?.key === "lifetime" ? null : meta?.key === "yearly" ? "year" : "month"),
  };
}

export default function useCheckout({ open, plans, planKey, loginRedirect = "/dashboard" }) {
  const router = useRouter();
  const [view, setView] = useState("select"); // select | checkout | success
  const [method, setMethod] = useState("card");
  const [promoOpen, setPromoOpen] = useState(false);
  const [promo, setPromo] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [args, setArgs] = useState(null);
  const [phase, setPhaseState] = useState("activating"); // activating | active | slow
  const [receipt, setReceipt] = useState(null);
  const phaseRef = useRef("activating");
  const metaRef = useRef(null);
  const sigRef = useRef(null); // the plan as it was before paying
  const pollRef = useRef(null);
  const timersRef = useRef([]);
  const openedRef = useRef(false);

  const setPhase = (p) => { phaseRef.current = p; setPhaseState(p); };
  const clearTimers = () => {
    if (pollRef.current) clearInterval(pollRef.current);
    timersRef.current.forEach((t) => { clearTimeout(t); clearInterval(t); });
    timersRef.current = [];
  };

  // fresh state each time the window opens
  useEffect(() => {
    if (!open) return;
    setView("select"); setMethod("card"); setPromoOpen(false); setPromo("");
    setError(""); setBusy(false); setArgs(null); setPhase("activating"); setReceipt(null);
    openedRef.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // tidy up polling, timers and any Paddle frame
  useEffect(() => () => {
    clearTimers();
    try { window?.Paddle?.Checkout?.close?.(); } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (open) return;
    try { window?.Paddle?.Checkout?.close?.(); } catch {}
  }, [open]);

  const upgradedPlan = () => (metaRef.current?.key === "lifetime" ? "lifetime" : "pro");

  // Go to a fresh dashboard that celebrates. router.push("/dashboard") does
  // nothing when the window is already open ON /dashboard, so reload there.
  const goDashboard = () => {
    clearTimers();
    if (phaseRef.current === "active") markJustUpgraded(upgradedPlan()); // otherwise the dashboard waits for it
    if (router.pathname === "/dashboard") window.location.reload();
    else router.push("/dashboard");
  };

  // plan confirmed on the server
  const activate = async (userData) => {
    if (phaseRef.current === "active") return;
    setPhase("active");
    clearPlanPending();
    if (pollRef.current) clearInterval(pollRef.current);
    try {
      if (userData) await saveToIndexedDB("user-data", userData);
      window.dispatchEvent(new CustomEvent("jx-sub-changed"));
    } catch {}
  };

  const startPolling = () => {
    if (pollRef.current) clearInterval(pollRef.current);
    let attempts = 0;
    pollRef.current = setInterval(async () => {
      attempts++;
      try {
        const userData = await fetchPlanUser();
        if (planApplied(userData?.subscription, sigRef.current)) { activate(userData); return; }
      } catch {}
      if (attempts >= 24) {
        clearInterval(pollRef.current);
        if (phaseRef.current !== "active") setPhase("slow");
      }
    }, 5000);
  };

  // Paddle's checkout.completed (bridged by PaddleLoader) and the server's
  // confirmation (PaddleLoader's retrying verify)
  useEffect(() => {
    if (!open) return undefined;
    const onPaddle = (e) => {
      if (e?.detail?.name !== "checkout.completed") return;
      setReceipt(toReceipt(e.detail.data, metaRef.current));
      setView("success");
      setPhase("activating");
      markPlanPending(upgradedPlan(), sigRef.current); // survives closing the window
      startPolling();
      const t = setTimeout(() => { if (phaseRef.current === "activating") setPhase("slow"); }, 45000);
      timersRef.current.push(t);
    };
    const onVerified = async (e) => {
      if (!e?.detail?.ok) { if (phaseRef.current !== "active") setPhase("slow"); return; }
      let userData = null;
      try { userData = await fetchPlanUser(); } catch {}
      activate(userData);
    };
    window.addEventListener("jx-paddle", onPaddle);
    window.addEventListener("jx-paddle-verified", onVerified);
    return () => { window.removeEventListener("jx-paddle", onPaddle); window.removeEventListener("jx-paddle-verified", onVerified); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // open Paddle inline once the frame container is in the DOM
  useEffect(() => {
    if (view !== "checkout" || !args || openedRef.current) return undefined;
    let tries = 0;
    const id = setInterval(() => {
      tries += 1;
      const el = document.querySelector(".jx-paddle-frame");
      if (el && window?.Paddle?.Checkout) {
        clearInterval(id);
        openedRef.current = true;
        try {
          const customer = args.email && /\S+@\S+\.\S+/.test(args.email) ? { email: args.email } : undefined;
          window.Paddle.Checkout.open({
            items: [{ priceId: args.priceId, quantity: 1 }],
            customData: { userId: args.userId },
            ...(customer ? { customer } : {}),
            ...(args.promo ? { discountCode: args.promo } : {}),
            settings: {
              displayMode: "inline",
              frameTarget: "jx-paddle-frame",
              frameInitialHeight: 460,
              frameStyle: "width:100%; min-width:280px; background-color: #ffffff; border: none;",
              theme: "light",
              allowLogout: false,
              showAddDiscounts: !args.promo,
              showAddTaxId: true,
            },
          });
        } catch (err) {
          console.error("Paddle inline open failed:", err);
          setError("Checkout did not open. Try again.");
          setView("select");
        }
      } else if (tries > 60) {
        clearInterval(id);
        setError("The payment form is still loading. Try again in a moment.");
        setView("select");
      }
    }, 50);
    return () => clearInterval(id);
  }, [view, args]);

  const resolveUser = async () => {
    try {
      const user = await fetchPlanUser();
      sigRef.current = planSig(user?.subscription);
      return { userId: user?.userId || user?._id, email: user?.email };
    } catch {
      return { userId: null, email: null };
    }
  };

  const plan = plans?.[planKey] || {};

  const start = async () => {
    if (busy) return;
    setError("");
    if (method === "crypto") {
      setBusy(true);
      router.push({ pathname: "/cryptobillingpage", query: { planName: plan.planName, period: plan.period, amount: plan.amount } });
      return;
    }
    if (!plan?.paddlePriceId) { setError("Card payment is not available for this plan right now. Try crypto, or contact us."); return; }
    if (!window?.Paddle?.Checkout) { setError("The payment form is still loading. Try again in a moment."); return; }
    setBusy(true);
    const { userId, email } = await resolveUser();
    if (!userId) { router.push(`/login?redirect=${encodeURIComponent(loginRedirect)}`); return; }
    openedRef.current = false;
    metaRef.current = { key: planKey, name: plan.planName, promo: promo.trim() || null };
    setArgs({ priceId: plan.paddlePriceId, userId, email, promo: promo.trim() });
    setView("checkout");
    setBusy(false);
  };

  const back = () => {
    try { window?.Paddle?.Checkout?.close?.(); } catch {}
    openedRef.current = false;
    setArgs(null);
    setView("select");
  };

  return { view, phase, slow: phase === "slow", receipt, goDashboard, method, setMethod, promoOpen, setPromoOpen, promo, setPromo, busy, error, start, back };
}
