"use client";

/* toast: { type: "success" | "danger" | "info", msg, title?, low? } | null.
   A new object shows a new message. How long it stays depends on its length
   (ToastCard), so the parent clearing it early does not cut it short. */

import { useEffect, useRef, useState } from "react";
import ToastCard, { readTime } from "@/components/ui/ToastCard";

export default function Toast({ toast }) {
  const [shown, setShown] = useState(null);
  const n = useRef(0);
  useEffect(() => {
    if (!toast) return;
    n.current += 1;
    setShown({ ...toast, key: n.current });
    try { navigator.vibrate?.(toast.type === "danger" ? [12, 40, 12] : 16); } catch {}
  }, [toast]);
  if (!shown) return null;
  return (
    <ToastCard key={shown.key} type={shown.type} title={shown.title} low={shown.low} life={readTime(`${shown.title || ""}${shown.msg}`, shown.type)} onClose={() => setShown((x) => (x?.key === shown.key ? null : x))}>
      {shown.msg}
    </ToastCard>
  );
}
