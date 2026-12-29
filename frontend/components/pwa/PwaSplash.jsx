"use client";

import { useEffect, useState } from "react";
import { siteFonts } from "@/components/site/fonts";
import s from "./PwaSplash.module.css";

/* Opening screen, only when JournalX runs as an installed app and only once per
   launch: the wordmark on the theme's own background, then it fades away. */
export default function PwaSplash() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true;
    if (!standalone) return undefined;
    try {
      if (sessionStorage.getItem("jx-splash-shown") === "1") return undefined;
      sessionStorage.setItem("jx-splash-shown", "1");
    } catch {}
    setShow(true);
    const t = setTimeout(() => setShow(false), 2100); // 1.6s, then a 0.5s fade (in the CSS)
    return () => clearTimeout(t);
  }, []);

  if (!show) return null;
  return (
    <div className={`st st-over ${siteFonts} ${s.splash}`} aria-hidden="true">
      <span className={s.word}>Journal<em>X</em></span>
    </div>
  );
}
