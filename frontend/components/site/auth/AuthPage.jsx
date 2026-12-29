/* Layout for sign-in screens: short header, form on the left, a sample diary on
   the right. The diary is only downloaded where there is room to show it. */

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { siteFonts } from "../fonts";
import { Logo, ThemeButton } from "../SiteShell";
import { nextPath } from "./next";
import s from "./Auth.module.css";

const Diary = dynamic(() => import("../landing/Diary"), { ssr: false });

export function useWide() {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(min-width: 1081px)");
    const sync = () => setWide(m.matches);
    sync();
    m.addEventListener("change", sync);
    return () => m.removeEventListener("change", sync);
  }, []);
  return wide;
}

/* Link between the sign-in pages that keeps where the visitor was going. */
export function KeepNext({ href, ...rest }) {
  const [to, setTo] = useState(href);
  useEffect(() => { const n = nextPath(); setTo(n ? `${href}?redirect=${encodeURIComponent(n)}` : href); }, [href]);
  return <a className="st-link" href={to} {...rest} />;
}

/* other: [question, label, href] in the header. aside: replaces the diary.
   roomy: a wide main column with a narrow aside, for the payment pages. */
export default function AuthPage({ title, lead, step, other, aside, roomy, children }) {
  const wide = useWide();
  return (
    <div className={`st ${siteFonts} ${s.page}`}>
      <header className={s.head}>
        <div className="st-wrap">
          <Logo />
          <ThemeButton />
          {other && <span className={s.other}><span>{other[0]} </span><KeepNext href={other[2]}>{other[1]}</KeepNext></span>}
        </div>
      </header>
      <main className={`st-wrap ${s.main} ${roomy ? s.roomy : ""}`}>
        <div className={s.col}>
          {step && <p className={s.step}>{step}</p>}
          <h1>{title}</h1>
          {lead && <p className={s.lead}>{lead}</p>}
          {children}
        </div>
        <div className={s.aside}>{aside || (wide && <Diary />)}</div>
      </main>
      <footer className={s.foot}>
        <div className="st-wrap">
          <a href="/terms-services">Terms</a><a href="/privacy-policy">Privacy</a><a href="/contact">Contact</a>
        </div>
      </footer>
    </div>
  );
}
