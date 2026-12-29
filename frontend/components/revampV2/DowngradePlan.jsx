"use client";

/* Settings → Plan & billing: "Switch to Free".
   - Paddle subscriptions are cancelled at the end of the paid period, so the
     user keeps Pro until then and is never charged again (undo available).
   - Trials / crypto / other non-renewing plans switch immediately.
   - Lifetime has nothing to cancel; Google Play plans are managed in Play.
   A window spells out exactly what changes before anything runs. Renders a list row. */

import { useState } from "react";
import Window from "@/components/app/Window";
import v from "@/components/app/TradeWindows.module.css";
import c from "@/components/app/Settings.module.css";
import { PLAN_RULES } from "@/utils/planRestrictions";
import { saveToIndexedDB } from "@/utils/indexedDB";

const API = process.env.NEXT_PUBLIC_API_URL;
const F = PLAN_RULES.free.limits;
const LOSSES = [
  `Logging drops to ${F.tradeLimitPerMonth} trades a month`,
  `Only your last ${F.historyDays} days of history stay visible`,
  `Free includes ${F.accountLimit} journal`,
  "Advanced analytics, exports and exchange sync are locked",
];

const fmt = (x) => (x ? new Date(x).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" }) : null);

async function refreshUser() {
  try {
    const res = await fetch(`${API}/api/auth/user-info`, { credentials: "include" });
    const json = await res.json();
    const userData = json?.userData || json;
    if (userData) await saveToIndexedDB("user-data", userData);
    window.dispatchEvent(new CustomEvent("jx-sub-changed"));
  } catch {}
}

export default function DowngradePlan({ sub = {} }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  const source = sub.source || "none";
  const recurring = source === "paddle" && (sub.type || "") === "recurring";
  const until = fmt(sub.expiresAt);
  const cancelAt = fmt(sub.cancelAt);
  const daysLeft = sub.expiresAt ? Math.max(0, Math.ceil((new Date(sub.expiresAt).getTime() - Date.now()) / 864e5)) : null;

  const call = async (path, body) => {
    setBusy(true); setError("");
    try {
      const res = await fetch(`${API}${path}`, {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body || {}),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "Something went wrong. Please try again.");
      await refreshUser();
      return json;
    } catch (e) {
      setError(e.message);
      return null;
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    const r = await call("/api/subscription/downgrade", { confirm: true });
    if (!r) return;
    setOpen(false);
    setDone(r.mode === "scheduled" ? `Done. You'll keep Pro until ${fmt(r.effectiveAt) || "the end of this period"}, then switch to Free. You won't be charged again.` : "Done. You're now on the Free plan.");
  };
  const undo = async () => {
    const r = await call("/api/subscription/downgrade/undo");
    if (r) setDone("Your Pro plan will keep renewing as before.");
  };

  if (source === "play") {
    return <li><div><b>Switch to Free</b><small>You bought this plan in the Android app. Cancel it in Google Play, under Subscriptions.</small></div></li>;
  }

  // already scheduled: show when it happens, with a way back
  if (cancelAt) {
    return (
      <li role="status">
        <div>
          <b>Switching to Free on {cancelAt}</b>
          <small>You keep Pro until then and won&apos;t be charged again.</small>
          {error && <small className={c.bad}>{error}</small>}
        </div>
        <button type="button" className="st-btn st-btn--sm" onClick={undo} disabled={busy}>{busy ? "Working…" : "Keep Pro"}</button>
      </li>
    );
  }

  return (
    <li>
      <div>
        <b>Switch to Free</b>
        <small role={done ? "status" : undefined}>{done || (recurring ? "Stops the renewal. You keep Pro for the time you have paid for." : "Moves you to the Free plan right away.")}</small>
      </div>
      <button type="button" className={`st-link ${c.plain}`} onClick={() => { setError(""); setOpen(true); }}>Switch</button>
      <Window
        open={open} onClose={() => setOpen(false)} busy={busy} size="sm" title="Switch to Free?" focus="[data-safe]"
        foot={(
          <>
            <span className={v.gap} />
            <button type="button" className="st-btn st-btn--sm" data-safe onClick={() => setOpen(false)} disabled={busy}>Keep Pro</button>
            <button type="button" className={`st-btn st-btn--sm ${v.danger}`} onClick={confirm} disabled={busy}>{busy ? "Switching…" : "Switch to Free"}</button>
          </>
        )}
      >
        <div className={v.stack}>
          <p>
            {recurring
              ? <>Your plan stops renewing. You keep Pro until <b>{until || "the end of this billing period"}</b> and won&apos;t be charged again.</>
              : <>This happens <b>right away</b>.{daysLeft ? ` The ${daysLeft} day${daysLeft === 1 ? "" : "s"} left on your plan won't be refunded.` : ""}</>}
          </p>
          <div>
            <h3 className={c.h3}>{recurring ? "After that" : "What changes"}</h3>
            <ul className={c.list}>{LOSSES.map((l) => <li key={l}>{l}</li>)}</ul>
          </div>
          <p>Your trades and journals are never deleted.</p>
          {error && <p className={v.bad} role="alert">{error}</p>}
        </div>
      </Window>
    </li>
  );
}
