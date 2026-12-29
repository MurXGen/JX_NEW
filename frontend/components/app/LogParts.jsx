/* Pieces of the Log trade form. */

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, ChevronUp, GripVertical, ImagePlus, Plus, X } from "lucide-react";
import DateTimePicker from "@/components/revampV2/DateTimePicker";
import l from "./LogTrade.module.css";

export { l };

/* 45m, 2h 15m, 3d 4h */
export function durationText(ms) {
  if (!(ms > 0) || !Number.isFinite(ms)) return "";
  const mins = Math.max(1, Math.round(ms / 60000));
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  if (h < 24) return mins % 60 ? `${h}h ${mins % 60}m` : `${h}h`;
  return h % 24 ? `${Math.floor(h / 24)}d ${h % 24}h` : `${Math.floor(h / 24)}d`;
}

/* One text or number box. pre/post: small text inside the box. */
export function Field({ label, pre, post, big, children, wide, ...input }) {
  const id = useRef(`f${Math.random().toString(36).slice(2, 8)}`).current;
  return (
    <div className={l.field} data-wide={wide || undefined}>
      <label htmlFor={id}>{label}</label>
      <div className={l.box} data-big={big || undefined}>
        {pre && <span aria-hidden="true">{pre}</span>}
        <input id={id} autoComplete="off" {...(input.type === "number" ? { step: "any", inputMode: "decimal" } : null)} {...input} />
        {post}
      </div>
      {children}
    </div>
  );
}

/* Two or three options side by side. options: [value, text, tone?] */
export function Choice({ label, options, value, onChange, show, small }) {
  return (
    <div className={l.field} data-small={small || undefined}>
      {show && <span className={l.lab}>{label}</span>}
      <div className={l.seg} role="group" aria-label={label}>
        {options.map(([v, text, tone]) => (
          <button key={String(v)} type="button" aria-pressed={value === v} data-tone={tone} onClick={() => onChange(v)}>{text}</button>
        ))}
      </div>
    </div>
  );
}

/* Tap to pick, tap again to clear. add: lets the trader type their own. */
export function Chips({ tone, label, options, value, onChange, add, placeholder, children }) {
  const [text, setText] = useState(null);
  const on = (o) => (Array.isArray(value) ? value.includes(o) : value === o);
  const commit = () => { const v = (text || "").trim(); if (v) add(v); setText(null); };
  return (
    <div className={l.field} role="group" aria-label={label}>
      <span className={l.lab}>{label}</span>
      <div className={l.chips} data-tone={tone}>
        {options.map((o) => <button key={o} type="button" className={l.chip} data-tone={tone} aria-pressed={on(o)} onClick={() => onChange(o)}>{o}</button>)}
        {add && (text === null
          ? <button type="button" className={l.chip} data-add onClick={() => setText("")}><Plus size={16} aria-hidden="true" /> Your own</button>
          : (
            <input
              className={l.chipInput} autoFocus value={text} placeholder={placeholder} aria-label={`New: ${label}`} maxLength={40}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); commit(); }
                if (e.key === "Escape") { e.preventDefault(); setText(null); }
              }}
              onBlur={commit}
            />
          ))}
        {children}
      </div>
    </div>
  );
}

/* A one-line row that opens to show its fields. Keeps them mounted once opened. */
export function Row({ id, title, value, tone = "gold", open, onToggle, disabled, children }) {
  const [seen, setSeen] = useState(open);
  useEffect(() => { if (open) setSeen(true); }, [open]);
  return (
    <section className={l.row} data-open={open || undefined}>
      <h3>
        <button type="button" aria-expanded={!!open} aria-controls={`lt-${id}`} disabled={disabled} onClick={onToggle}>
          <span>{title}</span>
          <span className={l.rowValue} data-tone={tone} data-set={!!value || undefined}>{value ? String(value).split(", ").map((x) => <span key={x}>{x}</span>) : <span>Add</span>}</span>
          <ChevronDown size={20} aria-hidden="true" />
        </button>
      </h3>
      <div id={`lt-${id}`} className={l.rowBody} hidden={!open}>{(open || seen) && children}</div>
    </section>
  );
}

/* 1 to 5 */
export function Scale({ label, value, onChange }) {
  const words = ["", "Very low", "Low", "Medium", "High", "Very high"];
  return (
    <div className={l.field} role="group" aria-label={label}>
      <span className={l.lab}>{label}{value > 0 && <b> {words[value]}</b>}</span>
      <div className={l.scale}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" aria-pressed={n === value} data-on={n <= value || undefined} aria-label={words[n]} onClick={() => onChange(n === value ? 0 : n)}>{n}</button>
        ))}
      </div>
    </div>
  );
}

const SPANS = [["5", "min", "5m"], ["15", "min", "15m"], ["30", "min", "30m"], ["1", "hour", "1h"], ["2", "hour", "2h"], ["4", "hour", "4h"], ["24", "hour", "1d"]];

/* kind: "now" | "times" | "length" */
export function Timing({ kind, onKind, form, set, history }) {
  const ms = form.entryTime && form.exitTime ? new Date(form.exitTime) - new Date(form.entryTime) : null;
  const avg = (win) => {
    const held = history
      .filter((t) => t.openTime && t.closeTime && Number(t.pnl) && Number(t.pnl) > 0 === win)
      .map((t) => new Date(t.closeTime) - new Date(t.openTime)).filter((x) => x > 0);
    return held.length ? durationText(held.reduce((a, b) => a + b, 0) / held.length) : "";
  };
  const win = kind === "times" && avg(true);
  const loss = kind === "times" && avg(false);
  return (
    <>
      <Choice label="When was it?" value={kind} onChange={onKind} options={[["now", "Just now", "plan"], ["times", "Pick times", "plan"], ["length", "How long", "plan"]]} />
      {kind === "times" && (
        <>
          <div className={l.two}>
            <div className={l.field}><span className={l.lab}>Opened</span><DateTimePicker value={form.entryTime} onChange={(v) => set("entryTime", v)} /></div>
            <div className={l.field}><span className={l.lab}>Closed</span><DateTimePicker value={form.exitTime} onChange={(v) => set("exitTime", v)} /></div>
          </div>
          {ms !== null && ms <= 0 && <p className={l.warn} role="alert">It closes before it opens. Check the two times.</p>}
          {(ms > 0 || win || loss) && (
            <p className={l.note}>
              {ms > 0 && <>Held for <b>{durationText(ms)}</b>. </>}
              {(win || loss) && <>You usually hold {win && <>winners <b>{win}</b></>}{win && loss && " and "}{loss && <>losers <b>{loss}</b></>}.</>}
            </p>
          )}
        </>
      )}
      {kind === "length" && (
        <>
          <div className={l.two}>
            <Field label="Date" type="date" value={form.tradeDate} onChange={(e) => set("tradeDate", e.target.value)} />
            <Field
              label="Held for" type="number" min="0" placeholder={form.durationUnit === "hour" ? "2.5" : "45"} value={form.durationVal}
              onChange={(e) => set("durationVal", e.target.value)}
              post={<Unit label="Unit" value={form.durationUnit} onChange={(u) => set("durationUnit", u)} options={[["min", "Mins"], ["hour", "Hours"]]} />}
            />
          </div>
          <div className={l.chips}>
            {SPANS.map(([v, u, text]) => (
              <button key={text} type="button" className={l.chip} data-tone="plan" aria-pressed={String(form.durationVal) === v && form.durationUnit === u} onClick={() => { set("durationVal", v); set("durationUnit", u); }}>{text}</button>
            ))}
          </div>
          <p className={l.note}>No date means today.</p>
        </>
      )}
    </>
  );
}

/* small unit switch inside a box */
export function Unit({ label, value, onChange, options }) {
  return (
    <span className={l.unit} role="group" aria-label={label}>
      {options.map(([v, text]) => <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}>{text}</button>)}
    </span>
  );
}

export function Shots({ list, max, bytes, onAdd, onRemove }) {
  const file = useRef(null);
  const [big, setBig] = useState(null);
  const left = max - list.length;
  return (
    <div className={l.field}>
      <input ref={file} type="file" accept="image/*" multiple hidden onChange={(e) => { onAdd(e.target.files); e.target.value = ""; }} />
      <div className={l.shots}>
        {list.map((img, i) => (
          <span key={img.url}>
            <button type="button" className={l.shot} aria-expanded={big === img.url} aria-label={`Screenshot ${i + 1}, ${big === img.url ? "show smaller" : "show larger"}`} onClick={() => setBig(big === img.url ? null : img.url)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.url} alt="" />
            </button>
            <button type="button" className={l.shotX} aria-label={`Remove screenshot ${i + 1}`} onClick={() => { onRemove(i); setBig(null); }}><X size={15} aria-hidden="true" /></button>
          </span>
        ))}
        {left > 0 && (
          <button type="button" className={l.addShot} data-first={!list.length || undefined} onClick={() => file.current?.click()}>
            <ImagePlus size={20} aria-hidden="true" /> {list.length ? "Add" : "Choose a screenshot"}
          </button>
        )}
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {big && <img className={l.shotBig} src={big} alt="Screenshot, larger" />}
      <p className={l.note}>{list.length ? `${list.length} of ${max}, ${(bytes / 1048576).toFixed(1)} MB of 10 MB.` : `You can also paste or drop an image anywhere in this window. Up to ${max}.`}</p>
    </div>
  );
}

/* order list: drag the handle, or use the arrows */
export function Arrange({ ids, names, onChange, onDone }) {
  const box = useRef(null);
  const [drag, setDrag] = useState(null);
  const swap = (from, to) => {
    if (to < 0 || to >= ids.length || from === to) return;
    const next = [...ids];
    next.splice(to, 0, next.splice(from, 1)[0]);
    onChange(next);
  };
  const move = (e) => {
    if (!drag) return;
    const r = box.current.getBoundingClientRect();
    const to = Math.max(0, Math.min(ids.length - 1, Math.floor((e.clientY - r.top) / (r.height / ids.length))));
    swap(ids.indexOf(drag), to);
  };
  const end = () => { if (drag) { setDrag(null); onDone(); } };
  return (
    <ol ref={box} className={l.order}>
      {ids.map((id, i) => (
        <li key={id} data-drag={drag === id || undefined}>
          <span
            className={l.grip} aria-hidden="true"
            onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); setDrag(id); }}
            onPointerMove={move} onPointerUp={end} onPointerCancel={end}
          ><GripVertical size={20} /></span>
          <span className={l.orderName}>{names[id] || id}</span>
          <button type="button" disabled={!i} aria-label={`Move ${names[id]} up`} onClick={() => { swap(i, i - 1); setTimeout(onDone, 0); }}><ChevronUp size={20} aria-hidden="true" /></button>
          <button type="button" disabled={i === ids.length - 1} aria-label={`Move ${names[id]} down`} onClick={() => { swap(i, i + 1); setTimeout(onDone, 0); }}><ChevronDown size={20} aria-hidden="true" /></button>
        </li>
      ))}
    </ol>
  );
}

export function JournalList({ accounts, activeId, balance, onPick, onNew }) {
  return (
    <>
      <ul className={l.journals}>
        {accounts.map((a) => (
          <li key={a._id}>
            <button type="button" aria-pressed={a._id === activeId} onClick={() => onPick(a)}>
              <span><b>{a.name}</b><small>{(a.currency || "").toUpperCase()}</small></span>
              <span className="st-num">{balance(a)}</span>
              <i aria-hidden="true">{a._id === activeId && <Check size={18} strokeWidth={2.6} />}</i>
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="st-btn st-btn--sm" onClick={onNew}><Plus size={18} aria-hidden="true" /> New journal</button>
    </>
  );
}
