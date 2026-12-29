/* 404: says what happened and where to go. No automatic redirect. */

import Head from "next/head";
import SiteShell from "@/components/site/SiteShell";
import s from "@/components/site/Read.module.css";

/* x, body top, body height, down? ; the fifth slot is the missing candle */
const BARS = [[10, 150, 50], [64, 120, 54], [118, 132, 38, 1], [172, 92, 56], [280, 70, 48], [334, 82, 40, 1], [388, 36, 60]];

export default function NotFound() {
  return (
    <>
      <Head>
        <title>Page Not Found | JournalX</title>
        <meta name="description" content="This page does not exist or has moved. Find your way back to the JournalX trading journal." />
        <meta name="robots" content="noindex, follow" />
      </Head>
      <SiteShell>
        <div className={`st-wrap ${s.lost}`}>
          <div>
            <h1>There is a gap in this chart</h1>
            <p>The page you opened does not exist or has moved. Check the address, or pick up from one of these.</p>
            <div className="st-actions"><a className="st-btn st-btn--gold" href="/">Go to the homepage</a><a className="st-btn" href="/dashboard">Open my journal</a></div>
            <ul className={s.more}>{[["Blog", "/blogs"], ["Free calculators", "/tools"], ["Pricing", "/pricing"], ["Contact", "/contact"]].map(([l, h]) => <li key={h}><a className="st-link" href={h}>{l}</a></li>)}</ul>
          </div>
          <svg viewBox="0 0 434 230" aria-hidden="true">
            {BARS.map(([x, y, h, down]) => <g key={x} className={down ? s.gDown : s.gUp}><rect x={x + 16} y={y - 16} width="4" height={h + 32} /><rect x={x} y={y} width="36" height={h} rx="3" /></g>)}
            <rect x="226" y="82" width="36" height="58" rx="3" className={s.gGap} />
          </svg>
        </div>
      </SiteShell>
    </>
  );
}
NotFound.site = true;
