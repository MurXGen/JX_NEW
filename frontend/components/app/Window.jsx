"use client";

/* The one window frame: centred card on larger screens, bottom sheet on phones.
   Keeps focus inside, stops the page scrolling, closes on Escape or a click
   outside. Windows can stack; only the top one listens to the keyboard. */

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, X } from "lucide-react";
import { siteFonts } from "@/components/site/fonts";
import w from "./Window.module.css";

const stack = [];

/* title: heading. sub: one line under it. head: extra header content.
   foot: footer content. busy: blocks closing. onBack: shows a back arrow.
   size: "sm" | "md" | "lg" | "xl". focus: selector to focus first (mouse users) */
export default function Window({ open, onClose, onBack, title, sub, head, foot, busy, size = "md", focus, label, className = "", z, children }) {
  const root = useRef(null);
  const id = useRef({});
  const close = useRef(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => { close.current = busy ? null : onClose; });

  useEffect(() => {
    if (!open || !mounted) return undefined;
    const me = id.current;
    const back = document.activeElement;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    stack.push(me);
    const fine = window.matchMedia("(pointer: fine)").matches;
    const first = fine && focus ? root.current?.querySelector(focus) : null;
    (first || root.current)?.focus({ preventScroll: true });

    const onKey = (e) => {
      if (stack[stack.length - 1] !== me || e.defaultPrevented) return;
      const at = document.activeElement;
      // menus and date pickers are drawn outside the window and close themselves
      const outside = at && at !== document.body && !root.current?.contains(at);
      if (e.key === "Escape") {
        if (outside || document.querySelector(".jx-dd__panel")) return;
        close.current?.();
        return;
      }
      if (e.key !== "Tab" || outside || !root.current) return;
      const els = [...root.current.querySelectorAll("a[href], button:not(:disabled), input:not(:disabled), select, textarea, audio, [tabindex='0']")].filter((x) => x.offsetParent);
      if (!els.length) return;
      const last = els[els.length - 1];
      if (!root.current.contains(at) || (!e.shiftKey && at === last)) { e.preventDefault(); els[0].focus(); }
      else if (e.shiftKey && (at === els[0] || at === root.current)) { e.preventDefault(); last.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      stack.splice(stack.indexOf(me), 1);
      if (!stack.length) document.body.style.overflow = before;
      if (back?.isConnected) back.focus?.({ preventScroll: true });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mounted]);

  if (!open || !mounted) return null;
  return createPortal(
    <div
      className={`st st-over jxs ${siteFonts} ${w.scrim}`}
      style={z ? { zIndex: z } : undefined}
      onMouseDown={(e) => { if (e.target === e.currentTarget) close.current?.(); }}
      onClick={(e) => e.stopPropagation()}
    >
      <div ref={root} className={`${w.win} ${className}`} data-size={size} role="dialog" aria-modal="true" aria-label={label || (typeof title === "string" ? title : undefined)} tabIndex={-1}>
        <header className={w.head}>
          {onBack && <button type="button" className={w.icon} onClick={onBack} disabled={busy} aria-label="Back"><ArrowLeft size={20} aria-hidden="true" /></button>}
          <div className={w.titles}>
            <h2 className={w.title}>{title}</h2>
            {sub && <p className={w.sub}>{sub}</p>}
          </div>
          {head}
          <button type="button" className={w.icon} onClick={() => close.current?.()} disabled={busy} aria-label="Close"><X size={21} aria-hidden="true" /></button>
        </header>
        <div className={w.body} data-body>{children}</div>
        {foot && <footer className={w.foot}>{foot}</footer>}
      </div>
    </div>,
    document.body,
  );
}
