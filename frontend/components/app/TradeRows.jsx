/* Trades log: one trade as a row, the table, and the actions menu. */

import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowDownRight, ArrowRight, ArrowUpRight, Check, Download, Image as ImageIcon, MoreVertical, Pencil, Share2, Trash2 } from "lucide-react";
import { durationText } from "./LogParts";
import { ruleStatusOf } from "@/utils/tradeRules";
import { symbolTone, tone } from "./overviewParts";
import t9 from "./TradesLog.module.css";

export const imagesOf = (t) => (t.images || []).map((i) => (typeof i === "string" ? { url: i } : i)).filter((i) => i?.url);
export const setupOf = (t) => t.strategy || t.reason?.[0] || "";
export const entryOf = (t) => t.avgEntryPrice || t.entryPrice || t.entries?.[0]?.price;
export const exitOf = (t) => t.avgExitPrice || t.exitPrice || t.exits?.[0]?.price;
export const mistakesOf = (t) => (t.mistakes || []).filter((m) => m && m !== "None");
export const nameOf = (t) => t.symbol || t.ticker || "No symbol";
const isLong = (t) => String(t.direction).toLowerCase() === "long";
export const heldOf = (t) => (t.openTime && t.closeTime ? durationText(new Date(t.closeTime) - new Date(t.openTime)) : "");
export const clock = (v) => new Date(v).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
export const shortDate = (v) => new Date(v).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

/* Edit, export, share, delete. A menu beside the button; a bottom sheet on phones. */
export function RowMenu({ name, onEdit, onExport, onShare, onDelete }) {
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(null);
  const btn = useRef(null);
  const menu = useRef(null);

  useLayoutEffect(() => {
    if (!open) return undefined;
    const place = () => {
      const r = btn.current?.getBoundingClientRect();
      if (!r) return;
      const h = menu.current?.offsetHeight || 220;
      const up = window.innerHeight - r.bottom < h + 16 && r.top > h;
      setAt({ left: Math.max(8, r.right - 232), top: up ? r.top - h - 6 : r.bottom + 6 });
    };
    place();
    menu.current?.querySelector("button")?.focus({ preventScroll: true });
    const out = (e) => { if (!menu.current?.contains(e.target) && !btn.current?.contains(e.target)) setOpen(false); };
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    document.addEventListener("pointerdown", out);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
      document.removeEventListener("pointerdown", out);
    };
  }, [open]);

  const onKey = (e) => {
    const items = [...menu.current.querySelectorAll("button")];
    const i = items.indexOf(document.activeElement);
    const go = { ArrowDown: (i + 1) % items.length, ArrowUp: (i - 1 + items.length) % items.length, Home: 0, End: items.length - 1 }[e.key];
    if (go !== undefined) { e.preventDefault(); items[go].focus(); }
    if (e.key === "Escape" || e.key === "Tab") { e.preventDefault(); e.stopPropagation(); setOpen(false); btn.current?.focus(); }
  };
  const item = (Icon, text, fn, bad) => (
    <button type="button" role="menuitem" data-bad={bad || undefined} onClick={() => { setOpen(false); fn(); }}><Icon size={19} aria-hidden="true" /> {text}</button>
  );

  return (
    <>
      <button ref={btn} type="button" className={t9.more} aria-label={`Actions for ${name}`} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}><MoreVertical size={20} aria-hidden="true" /></button>
      {open && createPortal(
        <div className={`st st-over ${t9.menuWrap}`}>
          <div ref={menu} role="menu" aria-label={`Actions for ${name}`} className={t9.menu} style={at ? { "--x": `${at.left}px`, "--y": `${at.top}px` } : { visibility: "hidden" }} onKeyDown={onKey}>
            {item(Pencil, "Edit trade", onEdit)}
            {item(Share2, "Save share image", onShare)}
            {item(Download, "Export as CSV", onExport)}
            {item(Trash2, "Delete trade", onDelete, true)}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}

export function Tick({ on, label, onChange }) {
  return (
    <button type="button" role="checkbox" aria-checked={on} aria-label={label} className={t9.tick} onClick={onChange}>
      <span>{on === true && <Check size={15} strokeWidth={3} aria-hidden="true" />}{on === "mixed" && <i />}</span>
    </button>
  );
}

const num = (v, d = 2) => (v ? Number(v).toLocaleString(undefined, { maximumFractionDigits: Math.abs(v) < 10 ? 5 : d }) : "");

/* what the trader noted, as chips: setup, feeling, then what to work on */
const tagsOf = (t) => {
  const status = ruleStatusOf(t);
  const m = mistakesOf(t);
  return [
    setupOf(t) && ["gold", setupOf(t)],
    typeof t.emotion === "string" && t.emotion && ["violet", t.emotion],
    status === "yes" && ["win", "Followed the plan"],
    status === "partial" && ["loss", "Broke a rule"],
    status === "no" && ["loss", "Broke your rules"],
    ...m.slice(0, 2).map((x) => ["peach", x]),
    m.length > 2 && ["peach", `${m.length - 2} more`],
  ].filter(Boolean);
};

export function TradeRow({ t, money, picking, picked, onPick, onOpen, onImages, showImages, showDate, menu }) {
  const shots = imagesOf(t);
  const pnl = Number(t.pnl) || 0;
  const long = isLong(t);
  const Way = long ? ArrowUpRight : ArrowDownRight;
  const [from, to] = [num(entryOf(t)), num(exitOf(t))];
  const tags = tagsOf(t);
  return (
    <li className={t9.item} data-on={picked || undefined}>
      <div className={t9.line}>
        {picking && <Tick on={picked} label={`Select ${nameOf(t)}`} onChange={onPick} />}
        <button type="button" className={t9.open} onClick={picking ? onPick : onOpen}>
          <span className={t9.way} data-tone={symbolTone(t.symbol || t.ticker)} aria-hidden="true"><Way size={22} /></span>
          <span className={t9.what}>
            <b>{nameOf(t)}</b>
            <span>{[long ? "Long" : "Short", showDate ? shortDate(t.closeTime) : clock(t.closeTime), heldOf(t) && `held ${heldOf(t)}`].filter(Boolean).join(", ")}</span>
          </span>
          <span className={t9.result}>
            <b className={`st-num ${tone(pnl)}`}>{money.full(pnl, true)}</b>
            {from && to && <span className="st-num"><span className="st-sr">from </span>{from} <ArrowRight size={14} aria-hidden="true" /><span className="st-sr"> to </span> {to}</span>}
          </span>
          {tags.length > 0 && <span className={t9.why}>{tags.map(([c, text]) => <span key={text} data-tone={c}>{text}</span>)}</span>}
        </button>
        {!picking && menu}
      </div>
      {showImages && shots.length > 0 && (
        <button type="button" className={t9.thumbs} aria-label={`View ${shots.length} screenshot${shots.length === 1 ? "" : "s"} of ${nameOf(t)}`} onClick={onImages}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {shots.slice(0, 3).map((s, i) => <img key={s.url || i} src={s.url} alt="" loading="lazy" width="112" height="70" />)}
          {shots.length > 3 && <span>+{shots.length - 3}</span>}
        </button>
      )}
    </li>
  );
}

export function TradeTable({ list, money, picking, picked, onPick, all, onAll, onOpen, onImages, menu }) {
  // only columns that at least one of these trades has a value for
  const cols = [
    ["Setup", setupOf],
    ["Entry", (t) => num(entryOf(t)), 1],
    ["Exit", (t) => num(exitOf(t)), 1],
    ["Size", (t) => num(t.totalQuantity), 1],
    ["Risk to reward", (t) => (t.rr ? String(t.rr).replace(/\s*:\s*/, " : ").replace(/^([\d.]+)$/, "1 : $1") : ""), 1],
    ["Held", heldOf, 1],
  ].filter(([, get]) => list.some(get));
  const shots = list.some((t) => imagesOf(t).length);
  return (
    <div className={t9.tableBox}>
      <table className={t9.table}>
        <thead>
          <tr>
            {picking && <th><Tick on={all} label="Select all" onChange={onAll} /></th>}
            <th>Trade</th>
            {cols.map(([n, , r]) => <th key={n} data-r={r}>{n}</th>)}
            <th data-r="1">Closed</th>
            <th data-r="1">P&amp;L</th>
            {shots && <th><span className="st-sr">Screenshots</span></th>}
            {!picking && <th><span className="st-sr">Actions</span></th>}
          </tr>
        </thead>
        <tbody>
          {list.map((t) => (
            <tr key={t._id} data-on={picked.has(t._id) || undefined} onClick={(e) => { if (!e.target.closest("button")) (picking ? onPick : onOpen)(t); }}>
              {picking && <td><Tick on={picked.has(t._id)} label={`Select ${nameOf(t)}`} onChange={() => onPick(t)} /></td>}
              <td><button type="button" className={t9.cellOpen} onClick={() => (picking ? onPick : onOpen)(t)}><b>{nameOf(t)}</b> <span>{isLong(t) ? "Long" : "Short"}</span></button></td>
              {cols.map(([n, get, r]) => <td key={n} data-r={r}>{get(t) || <span className={t9.none}>–</span>}</td>)}
              <td data-r="1">{shortDate(t.closeTime)}, {clock(t.closeTime)}</td>
              <td data-r="1"><b className={`${t9.cash} ${tone(Number(t.pnl))}`}>{money.full(t.pnl, true)}</b></td>
              {shots && <td>{imagesOf(t).length > 0 && <button type="button" className={t9.shotBtn} aria-label={`View ${imagesOf(t).length} screenshots`} onClick={() => onImages(t)}><ImageIcon size={18} aria-hidden="true" /> {imagesOf(t).length}</button>}</td>}
              {!picking && <td>{menu(t)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
