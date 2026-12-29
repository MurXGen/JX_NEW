/* A payment can be confirmed after the trader has left the checkout. This keeps
   asking the server from the dashboard, so the plan switches on in front of
   them instead of after a lucky refresh. */

import { useEffect, useRef, useState } from "react";
import { saveToIndexedDB } from "@/utils/indexedDB";
import { planIsOn, planSig } from "./planState";

const API = process.env.NEXT_PUBLIC_API_URL;
const KEY = "jx-plan-pending"; // card, UPI, PayPal: { plan, sig, at }
const ORDER = "jx-crypto-order"; // written by /cryptobillingpage
const HOUR = 36e5;

const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const drop = (k) => { try { localStorage.removeItem(k); } catch { /* private mode */ } };

export function markPlanPending(plan, sig) {
  try { localStorage.setItem(KEY, JSON.stringify({ plan, sig, at: Date.now() })); } catch { /* private mode */ }
}
export const clearPlanPending = () => drop(KEY);

export async function fetchPlanUser() {
  const res = await fetch(`${API}/api/auth/user-info`, { credentials: "include" });
  if (!res.ok) throw new Error(`user-info ${res.status}`);
  const json = await res.json();
  return json?.userData || json;
}

/* true once the server has applied the payment made after `sig` was taken */
export const planApplied = (sub, sig) => planIsOn(sub) && (!sig || planSig(sub) !== sig);

function waiting(userId) {
  const card = read(KEY);
  if (card && Date.now() - card.at < HOUR) return { ...card, how: "card" };
  if (card) drop(KEY);
  const order = read(ORDER);
  if (order?.id && order.user === userId && Date.now() - order.at < 24 * HOUR) return { how: "crypto", id: order.id, plan: order.period === "lifetime" ? "lifetime" : "pro", period: order.period };
  return null;
}

/* Returns { how, period, busy, check } while a payment is waiting, else null. */
export default function usePlanWatch(userId, onApplied) {
  const [wait, setWait] = useState(null);
  const [busy, setBusy] = useState(false);
  const done = useRef(onApplied);
  useEffect(() => { done.current = onApplied; });

  const check = async (w) => {
    if (w.how === "crypto") {
      const res = await fetch(`${API}/api/crypto-payments/verify-payment`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId: w.id }) });
      if (!(await res.json().catch(() => ({})))?.success) return false;
    }
    const user = await fetchPlanUser();
    if (w.how === "crypto" ? !planIsOn(user?.subscription) : !planApplied(user?.subscription, w.sig)) return false;
    drop(w.how === "crypto" ? ORDER : KEY);
    try { await saveToIndexedDB("user-data", user); } catch { /* shown from state */ }
    window.dispatchEvent(new CustomEvent("jx-sub-changed"));
    setWait(null);
    done.current?.(user, w.plan);
    return true;
  };

  useEffect(() => {
    if (!userId) return undefined;
    const w = waiting(userId);
    if (!w) return undefined;
    setWait(w);
    let live = true;
    let timer;
    let left = 30;
    const every = w.how === "crypto" ? 30000 : 8000;
    const ask = async () => {
      let ok = false;
      if (!document.hidden) { left -= 1; try { ok = await check(w); } catch { /* next turn */ } }
      if (live && !ok && left > 0) timer = setTimeout(ask, every);
    };
    timer = setTimeout(ask, 1500);
    return () => { live = false; clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  if (!wait) return null;
  return { ...wait, busy, check: async () => { setBusy(true); try { await check(wait); } catch { /* stays waiting */ } finally { setBusy(false); } } };
}
