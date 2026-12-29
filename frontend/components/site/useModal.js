/* Keeps keyboard focus and page scroll inside a window that covers the page.
   Escape calls onClose when one is given. */
import { useEffect, useRef } from "react";

export default function useModal(root, open, onClose) {
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });

  useEffect(() => {
    if (!open) return undefined;
    const back = document.activeElement;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => {
      if (e.key === "Escape") { close.current?.(); return; }
      if (e.key !== "Tab" || !root.current) return;
      const els = [...root.current.querySelectorAll("a[href], button:not(:disabled), input, select, iframe")].filter((x) => x.offsetParent);
      const first = els[0];
      const last = els[els.length - 1];
      if (!first) return;
      if (!root.current.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = before;
      document.removeEventListener("keydown", onKey);
      if (back?.isConnected) back.focus?.({ preventScroll: true });
    };
  }, [open, root]);
}
