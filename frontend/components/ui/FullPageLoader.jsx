"use client";

/* Four candles that rise and fall, white or charcoal like the page. No text on
   screen; `label` is for screen readers. `Candles` is reused inside windows. */

// [colour, wick height, body height] in px
const CANDLES = [["up", 40, 22], ["down", 46, 28], ["up", 50, 30], ["up", 56, 36]];

const CSS = `
.jxl { position: fixed; inset: 0; z-index: 9999; display: grid; place-content: center; justify-items: center; gap: 16px; background: #fff; }
.jxl--in { position: absolute; z-index: 40; border-radius: inherit; background: color-mix(in srgb, var(--color-bg-surface) 90%, transparent); color: var(--color-text-primary); font: 600 17px/1.4 var(--jx-font); }
.jxl__candles { display: flex; align-items: center; gap: 12px; height: 64px; }
.jxl__c { position: relative; display: grid; place-items: center; width: 12px; height: var(--wick); color: #1fa56b; animation: jxl-wave 1.4s cubic-bezier(0.45, 0, 0.55, 1) var(--d) infinite; }
.jxl__c--down { color: #e4485a; }
.jxl__c::before { content: ""; position: absolute; left: 5px; top: 0; bottom: 0; width: 2px; background: currentColor; opacity: 0.55; }
.jxl__c i { position: relative; width: 12px; height: var(--body); border-radius: 3px; background: currentColor; animation: jxl-body 1.4s cubic-bezier(0.45, 0, 0.55, 1) var(--d) infinite; }
.jxl__sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
[data-theme="dark"] .jxl:not(.jxl--in) { background: #262624; }
[data-theme="dark"] .jxl__c { color: #3fae7b; }
[data-theme="dark"] .jxl__c--down { color: #e5675f; }
@keyframes jxl-wave { 0%, 100% { transform: translateY(6px); opacity: 0.55; } 50% { transform: translateY(-6px); opacity: 1; } }
@keyframes jxl-body { 0%, 100% { transform: scaleY(0.6); } 50% { transform: scaleY(1); } }
@media (prefers-reduced-motion: reduce) { .jxl__c, .jxl__c i { animation: none; } }
`;

export function Candles() {
  return (
    <div className="jxl__candles" aria-hidden="true">
      <style>{CSS}</style>
      {CANDLES.map(([dir, wick, body], i) => (
        <span key={i} className={`jxl__c jxl__c--${dir}`} style={{ "--wick": `${wick}px`, "--body": `${body}px`, "--d": `${i * 0.14}s` }}><i /></span>
      ))}
    </div>
  );
}

const FullPageLoader = ({ label = "Loading your journal…" }) => (
  <div className="jxl" role="status" aria-live="polite" aria-busy="true">
    <Candles />
    <span className="jxl__sr">{label}</span>
  </div>
);

export default FullPageLoader;
