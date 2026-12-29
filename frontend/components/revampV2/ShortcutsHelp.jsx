"use client";

/* Keyboard shortcuts, opened with "?" from anywhere in the dashboard. */

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import useModal from "@/components/site/useModal";
import { MOD, modLabel, useIsMac } from "./Kbd";
import s from "@/components/app/Shell.module.css";

const GROUPS = [
  ["Anywhere", [
    ["Log a trade", "L"], ["Overview", "G", "O"], ["Trades log", "G", "T"], ["Markets", "G", "M"], ["This list", "?"],
  ]],
  ["Trades log", [["Search", "/"]]],
  ["Windows", [["Save", MOD, "↵"], ["Confirm", "↵"], ["Close", "Esc"]]],
  ["Screenshots", [["Previous, next", "←", "→"], ["Zoom", "+", "−"]]],
];

export default function ShortcutsHelp({ open, onClose }) {
  const root = useRef(null);
  const mac = useIsMac();
  useModal(root, open, onClose);
  useEffect(() => { if (open) root.current?.querySelector("button")?.focus(); }, [open]);
  if (!open) return null;

  return createPortal(
    <div className={`st st-over ${s.scrim}`} onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div ref={root} className={s.keys} role="dialog" aria-modal="true" aria-labelledby="keys-title">
        <div className={s.keysHead}>
          <h2 id="keys-title">Keyboard shortcuts</h2>
          <button type="button" className={s.close} onClick={onClose} aria-label="Close"><X size={21} aria-hidden="true" /></button>
        </div>
        {GROUPS.map(([title, items]) => (
          <section key={title}>
            <b>{title}</b>
            <dl>
              {items.map(([label, ...keys]) => (
                <div key={label}><dt>{label}</dt><dd>{keys.map((k) => <kbd key={k}>{k === MOD ? modLabel(mac) : k}</kbd>)}</dd></div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </div>,
    document.body,
  );
}
