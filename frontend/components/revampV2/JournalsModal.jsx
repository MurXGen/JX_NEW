"use client";

/* Journals: switch between them, make one, edit or delete one. Switching keeps
   the choice in a cookie and reloads. */

import { useEffect, useMemo, useState } from "react";
import Cookies from "js-cookie";
import Window from "@/components/app/Window";
import { Field } from "@/components/app/LogParts";
import { tone, useMoney } from "@/components/app/overviewParts";
import v from "@/components/app/TradeWindows.module.css";
import s from "@/components/app/Settings.module.css";
import ConfirmDialog from "./ConfirmDialog";
import { createAccount, updateAccount, deleteAccount } from "@/api/auth";
import { canAddAccount, getPlanRules } from "@/utils/planRestrictions";
import { getFromIndexedDB } from "@/utils/indexedDB";
import { getCurrencySymbol } from "@/utils/currencySymbol";

const TONES = ["gold", "violet", "plan", "peach"];
const TYPES = [
  ["Spot", "violet", "You own what you buy"],
  ["Futures", "peach", "Leverage and contracts"],
  ["Paper", "plan", "Practice, no real money"],
];
const START = [1000, 5000, 10000, 25000, 100000];
const symbolOf = (c) => getCurrencySymbol((c || "USD").toLowerCase());

export function Journal({ acc, tint, on, balance, net, count, onPick, onEdit, onDelete }) {
  const money = useMoney(symbolOf(acc.currency));
  const type = acc.accountType || "spot";
  return (
    <li data-tone={tint} data-on={on || undefined}>
      <button type="button" className={s.pick} onClick={onPick} disabled={!onPick}>
        <b>{acc.name}</b><b className="st-num">{money.full(balance)}</b>
        <span>{type[0].toUpperCase() + type.slice(1)}, {(acc.currency || "USD").toUpperCase()}</span>
        <span>{count ? <><b className={`st-num ${tone(net)}`} style={{ fontSize: 16 }}>{money.full(net, true)}</b> in {count} trade{count === 1 ? "" : "s"}</> : "No trades yet"}</span>
      </button>
      <div className={s.acts}>
        <span>{on && "Open now"}</span>
        <button type="button" className="st-link" onClick={onEdit} aria-label={`Edit ${acc.name}`}>Edit</button>
        {onDelete && <button type="button" className="st-link" onClick={onDelete} aria-label={`Delete ${acc.name}`}>Delete</button>}
      </div>
    </li>
  );
}

export default function JournalsModal({
  open,
  onClose,
  accounts = [],
  trades = [],
  currentBalances = {},
  currentAccountId,
  initialView = "list",
  editAccountId = null, // when set, open straight on this journal's edit form
}) {
  const [view, setView] = useState(initialView); // 'list' | 'create'
  const [name, setName] = useState("");
  const [balance, setBalance] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [type, setType] = useState("Spot");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [full, setFull] = useState(false); // the plan has no room for another journal
  const [editingId, setEditingId] = useState(null); // null = create, else edit

  const startCreate = () => {
    setEditingId(null); setName(""); setBalance(""); setCurrency("USD"); setType("Spot"); setError(null);
    setView("create");
  };
  const startEdit = (acc) => {
    setEditingId(acc._id);
    setName(acc.name || "");
    setBalance(String(acc.startingBalance?.amount ?? ""));
    setCurrency((acc.currency || "USD").toUpperCase());
    setType((acc.accountType || "Spot").replace(/^\w/, (c) => c.toUpperCase()));
    setError(null);
    setView("create");
  };

  useEffect(() => {
    if (!open) return;
    // deep-link: jump straight to the active journal's edit form (balance)
    const target = editAccountId && accounts.find((a) => a._id === editAccountId);
    if (target) startEdit(target);
    else setView(initialView);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialView, editAccountId]);

  const pnlByAccount = useMemo(() => {
    const m = {};
    trades.forEach((t) => {
      if (!t.closeTime) return;
      m[t.accountId] = (m[t.accountId] || 0) + (Number(t.pnl) || 0);
    });
    return m;
  }, [trades]);

  const tradeCountByAccount = useMemo(() => {
    const m = {};
    trades.forEach((t) => {
      if (!t.accountId) return;
      m[t.accountId] = (m[t.accountId] || 0) + 1;
    });
    return m;
  }, [trades]);

  // delete-journal confirmation flow
  const [confirmDel, setConfirmDel] = useState(null); // account pending delete
  const [deleting, setDeleting] = useState(false);
  const [delError, setDelError] = useState(null);

  const confirmDeleteJournal = async () => {
    if (!confirmDel) return;
    setDeleting(true);
    setDelError(null);
    try {
      await deleteAccount(confirmDel._id);
      // if the deleted journal was active, hand over to a remaining one
      if (confirmDel._id === currentAccountId) {
        const next = accounts.find((a) => a._id !== confirmDel._id);
        try {
          if (next) {
            Cookies.set("accountId", next._id, { expires: 365 });
            Cookies.set("selectedAccount", next._id, { expires: 365 });
            localStorage.setItem("jx-account-id", next._id);
            if (next.currency) localStorage.setItem("jx-base-currency", next.currency.toUpperCase());
          } else {
            Cookies.remove("accountId");
            Cookies.remove("selectedAccount");
            localStorage.removeItem("jx-account-id");
          }
        } catch {}
      }
      onClose?.();
      window.location.reload();
    } catch (e) {
      console.error(e);
      setDelError("The journal was not deleted. Try again.");
      setDeleting(false);
    }
  };

  const switchTo = (acc) => {
    Cookies.set("accountId", acc._id, { expires: 365 });
    Cookies.set("selectedAccount", acc._id, { expires: 365 });
    try {
      localStorage.setItem("jx-account-id", acc._id);
      // dashboard + settings follow the active journal's currency
      if (acc.currency) localStorage.setItem("jx-base-currency", acc.currency.toUpperCase());
    } catch {}
    window.location.reload();
  };

  const save = async () => {
    if (!name.trim()) return setError("Give the journal a name.");
    // starting balance drives capital growth, drawdown % and returns
    if (balance === "" || !(Number(balance) > 0)) return setError("Add a starting balance above 0.");

    /* edit path, update name/currency/balance, then refresh */
    if (editingId) {
      setSaving(true);
      setError(null);
      try {
        await updateAccount(editingId, name.trim(), currency.toLowerCase(), Number(balance) || 0);
        // the journal being edited drives the dashboard currency if it's the active one
        try {
          if (editingId === currentAccountId && currency) {
            localStorage.setItem("jx-base-currency", currency.toUpperCase());
          }
        } catch {}
        onClose?.();
        window.location.reload();
      } catch (e) {
        console.error(e);
        setError("That did not save. Try again.");
        setSaving(false);
      }
      return;
    }

    /* plan limit: account/journal count */
    try {
      const userData = await getFromIndexedDB("user-data");
      const rules = getPlanRules(userData);
      if (!canAddAccount(userData, accounts.length)) {
        const limit = rules.limits.accountLimit;
        setFull(true);
        setError(
          `Your plan allows ${limit === Infinity ? "unlimited" : limit} journal${limit === 1 ? "" : "s"}.`,
        );
        return;
      }
    } catch {}

    setSaving(true);
    setError(null);
    try {
      await createAccount(
        name.trim(),
        currency.toLowerCase(),
        Number(balance) || 0,
        type.toLowerCase(),
      );
      // the freshly created journal becomes active → dashboard shows its currency
      try {
        if (currency) localStorage.setItem("jx-base-currency", currency.toUpperCase());
      } catch {}
      onClose?.(); // close the modal once the response is in
      window.location.reload(); // then refresh data with the new journal selected
    } catch (e) {
      console.error(e);
      setError("The journal was not made. Try again.");
      setSaving(false);
    }
  };

  const sym = symbolOf(currency);
  const set = (fn) => (e) => { fn(e.target.value); setError(null); };
  const form = view === "create";

  return (
    <>
      <Window
        open={open} onClose={onClose} busy={saving} size={form ? "md" : "sm"} focus={form ? "input" : undefined}
        title={!form ? "Journals" : editingId ? "Edit journal" : "New journal"}
        sub={!form ? "Keep strategies or accounts apart." : undefined}
        onBack={form && accounts.length ? () => { setError(null); setView("list"); } : undefined}
        foot={form ? (
          <>
            <span className={v.gap} />
            <button type="submit" form="jm-form" className="st-btn st-btn--sm st-btn--gold" disabled={saving}>{saving ? "Saving…" : editingId ? "Save" : "Make journal"}</button>
          </>
        ) : (
          <>
            <span className={v.gap} />
            <button type="button" className="st-btn st-btn--sm st-btn--gold" onClick={startCreate}>New journal</button>
          </>
        )}
      >
        {!form ? (
          accounts.length ? (
            <ul className={s.journals}>
              {accounts.map((acc, i) => {
                const net = pnlByAccount[acc._id] || 0;
                return (
                  <Journal
                    key={acc._id} acc={acc} tint={TONES[i % TONES.length]} on={acc._id === currentAccountId}
                    balance={currentBalances?.[acc.name] ?? (acc.startingBalance?.amount || 0) + net}
                    net={net} count={tradeCountByAccount[acc._id] || 0}
                    onPick={acc._id === currentAccountId ? null : () => switchTo(acc)} onEdit={() => startEdit(acc)}
                    onDelete={accounts.length > 1 ? () => { setDelError(null); setConfirmDel(acc); } : null}
                  />
                );
              })}
            </ul>
          ) : <div className={s.none}><b>No journals yet</b><p>Make one to start logging trades.</p></div>
        ) : (
          <form
            id="jm-form" className={s.sec} noValidate
            onSubmit={(e) => { e.preventDefault(); if (!saving) save(); }}
            onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key === "Enter") e.currentTarget.requestSubmit(); }}
          >
            {error && <p className={s.bad} role="alert">{error} {full && <a className="st-link" href="/pricing">See plans</a>}</p>}
            <Field label="Name" value={name} placeholder="Gold scalps" aria-invalid={(!!error && !name.trim()) || undefined} onChange={set(setName)} />
            <div className={s.group}>
              <div className={s.two}>
                <Field label="Starting balance" type="number" min="0" pre={sym} placeholder="10000" value={balance} aria-invalid={(!!error && !(Number(balance) > 0)) || undefined} onChange={set(setBalance)} />
                <div className={s.group}>
                  <label htmlFor="jm-cur">Currency</label>
                  <select id="jm-cur" className={s.select} value={currency} onChange={(e) => setCurrency(e.target.value)}>
                    {["USD", "USDT", "EUR", "INR"].map((c) => <option key={c}>{c}</option>)}
                  </select>
                </div>
              </div>
              <div className={s.chips} role="group" aria-label="Starting balance">
                {START.map((n) => <button key={n} type="button" data-tone="gold" aria-pressed={Number(balance) === n} onClick={() => { setBalance(String(n)); setError(null); }}>{sym}{n / 1000}k</button>)}
              </div>
            </div>
            {!editingId && (
              <div className={s.group}>
                <span id="jm-type">What do you trade here?</span>
                <div className={s.types} role="group" aria-labelledby="jm-type">
                  {TYPES.map(([t, tint, about]) => <button key={t} type="button" data-tone={tint} aria-pressed={type === t} onClick={() => setType(t)}><b>{t}</b>{about}</button>)}
                </div>
              </div>
            )}
          </form>
        )}
      </Window>

      <ConfirmDialog
        open={!!confirmDel} variant="danger" title={confirmDel ? `Delete ${confirmDel.name}?` : ""} confirmLabel="Delete" loading={deleting}
        message={delError || (confirmDel ? `${tradeCountByAccount[confirmDel._id] ? `Its ${tradeCountByAccount[confirmDel._id]} trade${tradeCountByAccount[confirmDel._id] === 1 ? " goes" : "s go"} with it. ` : ""}This cannot be undone.` : "")}
        onClose={() => setConfirmDel(null)} onConfirm={confirmDeleteJournal}
      />
    </>
  );
}
