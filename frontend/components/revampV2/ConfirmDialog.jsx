"use client";

/* Yes / no question. variant "danger" is for things that cannot be undone:
   there the safe answer has the focus. */

import Window from "@/components/app/Window";
import v from "@/components/app/TradeWindows.module.css";

export default function ConfirmDialog({ open, onClose, onConfirm, title, message, confirmLabel = "Confirm", variant = "primary", loading = false, zIndex = 1500 }) {
  const danger = variant === "danger";
  return (
    <Window
      open={open} onClose={onClose} busy={loading} size="sm" z={zIndex} title={title} focus={danger ? "[data-safe]" : "[data-go]"}
      foot={(
        <>
          <span className={v.gap} />
          <button type="button" className="st-btn st-btn--sm" data-safe onClick={onClose} disabled={loading}>Cancel</button>
          <button type="button" className={`st-btn st-btn--sm ${danger ? v.danger : "st-btn--gold"}`} data-go onClick={onConfirm} disabled={loading}>{loading ? "Working…" : confirmLabel}</button>
        </>
      )}
    >
      <p>{message}</p>
    </Window>
  );
}
