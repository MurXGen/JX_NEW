"use client";

/* The one toast design. Everything that shows a short message uses this:
   revampV2/Toast, "trade saved" and "you are on Pro". */

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, CircleAlert, Info, X } from "lucide-react";
import { siteFonts } from "@/components/site/fonts";
import s from "./ToastCard.module.css";

const KINDS = {
  success: { tone: "win", Icon: Check },
  danger: { tone: "loss", Icon: CircleAlert },
  info: { tone: "gold", Icon: Info },
};

/* All toasts share one column at the top (or bottom), so two at once sit under
   each other instead of on top of each other. */
function hostFor(low) {
  const id = low ? "jx-toasts-low" : "jx-toasts";
  let el = document.getElementById(id);
  if (!el) {
    el = document.createElement("div");
    el.id = id;
    document.body.appendChild(el);
  }
  el.className = `st st-over ${siteFonts} ${s.wrap}`;
  if (low) el.dataset.low = "";
  return el;
}

/* long enough to read, longer when something went wrong */
export const readTime = (text, type) => Math.min(9000, Math.max(type === "danger" ? 5000 : 3600, 1600 + String(text || "").length * 60));

/* type: success | danger | info. chip: { text, tone }, a number worth seeing.
   action: { label, onClick }. life: ms until it leaves by itself; the clock
   stops while it is pointed at, touched or focused.
   low: sits at the bottom, for messages about the page behind it */
export default function ToastCard({ type = "info", title, children, chip, action, low, life, onClose }) {
  const [host, setHost] = useState(null);
  const [held, setHeld] = useState(false);
  const [out, setOut] = useState(false);
  const [dx, setDx] = useState(0);
  const from = useRef(null);
  const left = useRef(life);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => setHost(hostFor(low)), [low]);

  useEffect(() => {
    if (!life || held || out) return undefined;
    const began = Date.now();
    const id = setTimeout(() => setOut(true), left.current);
    return () => { clearTimeout(id); left.current = Math.max(600, left.current - (Date.now() - began)); };
  }, [life, held, out]);
  useEffect(() => {
    if (!out) return undefined;
    const id = setTimeout(() => close.current?.(), 170);
    return () => clearTimeout(id);
  }, [out]);

  if (!host) return null;
  const { tone, Icon } = KINDS[type] || KINDS.info;
  const drop = () => {
    if (from.current == null) return;
    from.current = null;
    if (Math.abs(dx) > 80 && onClose) setOut(true); else setDx(0);
    setHeld(false);
  };
  return createPortal(
    <div
      className={s.card} data-tone={tone} data-kind={type} data-out={out || undefined} data-held={held || undefined} role={type === "danger" ? "alert" : "status"}
      style={dx ? { translate: `${dx}px 0`, opacity: Math.max(0.3, 1 - Math.abs(dx) / 260) } : undefined}
      // React sends clicks up to the window that showed the toast; keep them here
      onClick={(e) => e.stopPropagation()}
      onMouseEnter={() => setHeld(true)} onMouseLeave={() => { if (from.current == null) setHeld(false); }}
      onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}
      onPointerDown={(e) => { if (e.pointerType !== "mouse" && !e.target.closest("button")) { from.current = e.clientX; setHeld(true); } }}
      onPointerMove={(e) => { if (from.current != null) setDx(e.clientX - from.current); }}
      onPointerUp={drop} onPointerCancel={drop}
    >
      <span className={s.icon}><Icon size={20} strokeWidth={2.6} aria-hidden="true" /></span>
      <div className={s.text}>
        {(title || chip) && <b>{title}{chip && <em className="st-num" data-tone={chip.tone}>{chip.text}</em>}</b>}
        {children && <span>{children}</span>}
      </div>
      {action && <button type="button" className={s.action} onClick={action.onClick}>{action.label}</button>}
      {onClose && <button type="button" className={s.close} onClick={() => setOut(true)} aria-label="Dismiss"><X size={19} aria-hidden="true" /></button>}
      {life && <i className={s.time} style={{ animationDuration: `${life}ms` }} aria-hidden="true" />}
    </div>,
    host,
  );
}
