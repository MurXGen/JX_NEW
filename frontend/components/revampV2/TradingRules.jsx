"use client";

/* Trading rules.
   - <TradingRules />   Settings editor: add, edit, reorder and remove the
                        user's personal rules; saved to their profile.
   - <RulesChecklist /> The checklist shown when logging or editing a trade.
                        Ticking every rule = followed, some = partial,
                        none = broken. */

import { useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import { ArrowDown, ArrowUp, Check, Trash2 } from "lucide-react";
import c from "@/components/app/Settings.module.css";
import { getFromIndexedDB, saveToIndexedDB } from "@/utils/indexedDB";
import { MAX_RULES, MAX_RULE_TEXT, RULE_SUGGESTIONS, STATUS_META, newRuleId, statusFromChecks } from "@/utils/tradeRules";
import r from "./TradingRules.module.css";

const API = process.env.NEXT_PUBLIC_API_URL;

/* read the user's rules from the cached profile; refresh when they change */
export function useTradingRules() {
  const [rules, setRules] = useState(null); // null = loading
  useEffect(() => {
    let live = true;
    const load = async () => {
      try {
        const u = await getFromIndexedDB("user-data");
        if (live) setRules(Array.isArray(u?.tradingRules) ? u.tradingRules : []);
      } catch {
        if (live) setRules([]);
      }
    };
    load();
    window.addEventListener("jx-rules-changed", load);
    return () => { live = false; window.removeEventListener("jx-rules-changed", load); };
  }, []);
  return rules;
}

/* ================= Settings editor ================= */
export default function TradingRules({ onToast }) {
  const saved = useTradingRules();
  const [list, setList] = useState([]);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const addRef = useRef(null);

  useEffect(() => { if (saved) setList(saved.map((x) => ({ ...x }))); }, [saved]);

  const clean = (arr) => arr.map((x) => ({ id: x.id, text: x.text.replace(/\s+/g, " ").trim() })).filter((x) => x.text);
  const dirty = useMemo(() => JSON.stringify(clean(list)) !== JSON.stringify(clean(saved || [])), [list, saved]);
  const full = list.length >= MAX_RULES;
  const unused = RULE_SUGGESTIONS.filter((s) => !list.some((x) => x.text.trim().toLowerCase() === s.toLowerCase()));

  const add = (text) => {
    const t = String(text || "").replace(/\s+/g, " ").trim().slice(0, MAX_RULE_TEXT);
    if (!t || full) return;
    if (list.some((x) => x.text.trim().toLowerCase() === t.toLowerCase())) { setError("That rule is already on your list."); return; }
    setError("");
    setList((l) => [...l, { id: newRuleId(), text: t }]);
  };
  const edit = (id, text) => setList((l) => l.map((x) => (x.id === id ? { ...x, text: text.slice(0, MAX_RULE_TEXT) } : x)));
  const remove = (id) => setList((l) => l.filter((x) => x.id !== id));
  const move = (i, d) => setList((l) => {
    const j = i + d;
    if (j < 0 || j >= l.length) return l;
    const n = [...l];
    [n[i], n[j]] = [n[j], n[i]];
    return n;
  });

  const save = async () => {
    const rules = clean(list);
    setSaving(true); setError("");
    try {
      const res = await axios.put(`${API}/api/auth/trading-rules`, { rules }, { withCredentials: true });
      const next = res.data?.tradingRules || rules;
      const u = (await getFromIndexedDB("user-data")) || {};
      await saveToIndexedDB("user-data", { ...u, tradingRules: next });
      window.dispatchEvent(new CustomEvent("jx-rules-changed"));
      onToast?.("success", next.length ? `Saved ${next.length} rule${next.length === 1 ? "" : "s"}` : "Rules cleared");
    } catch (e) {
      setError(e?.response?.data?.message || "Couldn't save your rules. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  if (saved === null) return <p>Loading your rules</p>;
  return (
    <div className={c.sec}>
      <div className={r.legend}>
        <span data-tone="win"><b>Followed</b> all ticked</span>
        <span data-tone="gold"><b>Partly</b> some ticked</span>
        <span data-tone="loss"><b>Broken</b> none ticked</span>
      </div>

      {list.length > 0 && (
        <ol className={r.list}>
          {list.map((x, i) => (
            <li key={x.id}>
              <span aria-hidden="true">{i + 1}</span>
              <textarea rows={1} value={x.text} maxLength={MAX_RULE_TEXT} onChange={(e) => edit(x.id, e.target.value)} aria-label={`Rule ${i + 1}`} placeholder="Write the rule" />
              <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move rule ${i + 1} up`}><ArrowUp size={18} /></button>
              <button type="button" onClick={() => move(i, 1)} disabled={i === list.length - 1} aria-label={`Move rule ${i + 1} down`}><ArrowDown size={18} /></button>
              <button type="button" data-del="" onClick={() => remove(x.id)} aria-label={`Delete rule ${i + 1}`}><Trash2 size={18} /></button>
            </li>
          ))}
        </ol>
      )}

      {full ? <p>That is the most you can have: {MAX_RULES} rules.</p> : (
        <form className={c.inline} onSubmit={(e) => { e.preventDefault(); add(draft); setDraft(""); addRef.current?.focus(); }}>
          <div className={c.group}>
            <label htmlFor="jx-new-rule">{list.length ? "Add another" : "Write your first rule"}</label>
            <input id="jx-new-rule" ref={addRef} className={r.input} value={draft} onChange={(e) => { setDraft(e.target.value); setError(""); }} maxLength={MAX_RULE_TEXT} placeholder="Only trade A+ setups" />
          </div>
          <button type="submit" className="st-btn st-btn--sm" disabled={!draft.trim()}>Add</button>
        </form>
      )}

      {unused.length > 0 && !full && (
        <div className={c.group}>
          <span>Or pick one</span>
          <div className={c.chips}>{unused.map((x) => <button key={x} type="button" data-tone="plan" onClick={() => add(x)}>{x}</button>)}</div>
        </div>
      )}

      {error && <p className={c.bad} role="alert">{error}</p>}
      <p className={c.hint}>Changes count for new trades. Past trades keep the rules they were logged with.</p>
      {dirty && (
        <div className={r.foot}>
          <span>Not saved yet</span>
          <button type="button" className={`st-link ${c.plain}`} onClick={() => { setList((saved || []).map((x) => ({ ...x }))); setError(""); }} disabled={saving}>Undo</button>
          <button type="button" className="st-btn st-btn--sm st-btn--gold" onClick={save} disabled={saving}>{saving ? "Saving…" : "Save rules"}</button>
        </div>
      )}
    </div>
  );
}

/* ================= checklist on a trade =================
   value:     [{ ruleId, text, checked }] or null (not answered yet)
   rules:     the user's current rules [{ id, text }]
   onChange:  (checks) => void */
export function RulesChecklist({ rules = [], value, onChange, onManage, defaultChecked = false }) {
  // rows: the trade's saved snapshot when editing, else the current rules
  const rows = useMemo(() => {
    if (Array.isArray(value) && value.length) return value;
    return rules.map((x) => ({ ruleId: x.id, text: x.text, checked: defaultChecked }));
  }, [rules, value, defaultChecked]);
  const touched = (Array.isArray(value) && value.length > 0) || defaultChecked;
  const n = rows.filter((x) => x.checked).length;
  const status = touched ? statusFromChecks(rows) : "";
  const meta = STATUS_META[status];
  const look = { pos: "win", mid: "gold", neg: "loss" }[meta.tone] || "none";

  const toggle = (i) => onChange(rows.map((x, j) => (j === i ? { ...x, checked: !x.checked } : x)));
  const all = () => onChange(rows.map((x) => ({ ...x, checked: n !== rows.length })));

  return (
    <div className={r.check} role="group" aria-labelledby="jx-rules-q">
      <div className={r.checkHead}>
        <span className={r.checkTitle}>
          <b id="jx-rules-q">Did you follow your rules?</b>
          <small>Tick each one you kept on this trade.</small>
        </span>
        <span className={c.pill} data-tone={look} aria-live="polite">
          {touched ? `${meta.label}, ${n} of ${rows.length}` : `0 of ${rows.length}`}
        </span>
      </div>

      <ul className={r.rows}>
        {rows.map((x, i) => (
          <li key={x.ruleId || x.text}>
            <label className={r.row} data-on={x.checked || undefined}>
              <input type="checkbox" className={r.cbx} checked={!!x.checked} onChange={() => toggle(i)} />
              <span className={r.box} aria-hidden="true"><Check size={16} strokeWidth={3} /></span>
              <span className={r.rowText}>{x.text}</span>
            </label>
          </li>
        ))}
      </ul>

      <div className={r.checkFoot}>
        <button type="button" className="st-link" onClick={all}>{n === rows.length && touched ? "Clear all" : "Tick all"}</button>
        {!touched && <button type="button" className="st-link" onClick={() => onChange(rows.map((x) => ({ ...x, checked: false })))}>None of them</button>}
        {!touched && <span className={r.unanswered}>Skip this and the trade stays out of your rules score.</span>}
        {onManage && <button type="button" className="st-link" onClick={onManage}>Edit rules</button>}
      </div>
    </div>
  );
}
