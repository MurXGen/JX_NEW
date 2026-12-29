/* "On this page" list for articles and legal pages: folded above the text on
   small screens, opened beside it on wide ones (where opening moves nothing). */

import { useEffect, useRef } from "react";
import s from "./Read.module.css";

export const anchor = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

export default function Contents({ items }) {
  const box = useRef(null);
  useEffect(() => { if (window.matchMedia("(min-width: 1081px)").matches && box.current) box.current.open = true; }, []);
  if (!items.length) return <div />;
  return (
    <details className={s.toc} ref={box}>
      <summary>On this page</summary>
      <ul>{items.map((h) => <li key={h}><a href={`#${anchor(h)}`}>{h}</a></li>)}</ul>
    </details>
  );
}
