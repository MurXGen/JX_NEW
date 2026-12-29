"use client";

/* QuickFillChips, tappable chips that prefill a numeric field (position size,
   P&L, …). Ships a few defaults; users can add their own with "+ Custom",
   which persist in localStorage and can be removed with the × on the chip.
   Wraps responsively. */

import { useEffect, useState } from "react";
import { Plus, X } from "lucide-react";

const readCustom = (key) => {
  try {
    const r = JSON.parse(localStorage.getItem(key) || "null");
    return Array.isArray(r) ? r.map(String) : [];
  } catch {
    return [];
  }
};
const writeCustom = (key, list) => {
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch {}
};

export default function QuickFillChips({
  value,
  onPick,
  defaults = [],
  storageKey,
  prefix = "",
  allowNegative = false,
  tone = "plan",
}) {
  const [custom, setCustom] = useState([]);
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState("");

  useEffect(() => {
    setCustom(readCustom(storageKey));
  }, [storageKey]);

  const defStr = defaults.map(String);
  const all = [...defStr, ...custom.filter((c) => !defStr.includes(c))];
  const isCustom = (v) => custom.includes(v) && !defStr.includes(v);
  const label = (v) => `${prefix}${Number(v).toLocaleString(undefined, { maximumFractionDigits: 8 })}`;

  const commit = () => {
    const raw = text.trim();
    setText("");
    setAdding(false);
    if (!raw) return;
    const n = Number(raw);
    if (!Number.isFinite(n) || (!allowNegative && n < 0)) return;
    const v = String(n);
    if (!defStr.includes(v) && !custom.includes(v)) {
      const next = [...custom, v];
      setCustom(next);
      writeCustom(storageKey, next);
    }
    onPick(v);
  };

  const remove = (v) => {
    const next = custom.filter((c) => c !== v);
    setCustom(next);
    writeCustom(storageKey, next);
  };

  return (
    <div className="jx-quick" data-tone={tone} role="group" aria-label="Quick amounts">
      {all.map((v) => (
        <span key={v} style={{ display: "inline-flex", flex: "none" }}>
          <button type="button" className={`jx-chip ${String(value) === v ? "jx-chip--selected" : ""}`} aria-pressed={String(value) === v} onClick={() => onPick(v)}>{label(v)}</button>
          {isCustom(v) && <button type="button" className="jx-quick__x" aria-label={`Remove ${label(v)}`} onClick={() => remove(v)}><X size={16} aria-hidden="true" /></button>}
        </span>
      ))}
      {adding ? (
        <span className="jx-input" style={{ width: 124, flex: "none", minHeight: 38 }}>
          <input
            autoFocus type="number" step="any" inputMode="decimal" aria-label="Your own amount" value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") { e.preventDefault(); commit(); }
              if (e.key === "Escape") { e.preventDefault(); setText(""); setAdding(false); }
            }}
            onBlur={commit}
          />
        </span>
      ) : (
        <button type="button" className="jx-chip" data-add="" style={{ borderStyle: "dashed", flex: "none" }} onClick={() => setAdding(true)}><Plus size={16} aria-hidden="true" /> Your own</button>
      )}
    </div>
  );
}
