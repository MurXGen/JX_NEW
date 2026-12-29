"use client";

/* Bring trades in from a CSV: pick a template, upload, check, import.
   The file is read in the browser; POST /api/trades/bulk saves it. */

import { useEffect, useRef, useState } from "react";
import axios from "axios";
import Cookies from "js-cookie";
import Papa from "papaparse";
import { Download, Upload } from "lucide-react";
import Window from "@/components/app/Window";
import { tone, useMoney } from "@/components/app/overviewParts";
import v from "@/components/app/TradeWindows.module.css";
import Toast from "./Toast";
import { getFromIndexedDB, saveToIndexedDB } from "@/utils/indexedDB";
import { logTradeToSheet, tradeToSheetPayload } from "@/utils/tradeSheetLog";
import { scheduleAutoBackup } from "@/utils/driveBackup";
import { tradesRemaining } from "@/utils/planRestrictions";
import UpgradeSheet from "./UpgradeSheet";
import { QUICK_TEMPLATE, DETAILED_TEMPLATE, downloadTemplate } from "@/utils/csvTemplates";
import { parseImportRows } from "@/utils/importParse";

const API_BASE = process.env.NEXT_PUBLIC_API_URL;

const compactHdr = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
const OUR_COLUMNS = new Set([...QUICK_TEMPLATE.columns, ...DETAILED_TEMPLATE.columns].map(compactHdr));

/* Only accept a JournalX template CSV. Requires symbol + direction and rejects
   any unknown columns, so users get a clear "use our template" message instead
   of a raw broker export producing wrong data. */
function checkTemplate(fields = []) {
  const hs = fields.map(compactHdr).filter(Boolean);
  if (!hs.length) return { ok: false, reason: "empty" };
  if (!hs.includes("symbol") || !hs.includes("direction")) return { ok: false, reason: "missing" };
  const unknown = [...new Set((fields || []).filter((f) => f && !OUR_COLUMNS.has(compactHdr(f))))];
  if (unknown.length) return { ok: false, reason: "unknown", unknown };
  return { ok: true };
}

export default function ImportTradesModal({ open, onClose, onImported, file }) {
  const fileRef = useRef(null);
  const [rows, setRows] = useState([]);
  const [errors, setErrors] = useState([]);
  const [fileName, setFileName] = useState(null);
  const [computedCount, setComputedCount] = useState(0);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);
  const [showUpgrade, setShowUpgrade] = useState(false);
  const [upgradeReason, setUpgradeReason] = useState("");
  const [freeRemaining, setFreeRemaining] = useState(Infinity); // free monthly slots left
  // guided flow: 1 template → 2 upload → 3 review
  const [step, setStep] = useState(1);
  const [kind, setKind] = useState("quick");
  const [dragOver, setDragOver] = useState(false);
  // a file dropped on the page before this window opened
  useEffect(() => {
    if (open && file) { setStep(2); handleFile(file); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, file]);
  // a clean parse jumps straight to the review step
  useEffect(() => { if (rows.length > 0) setStep(3); }, [rows]);
  useEffect(() => {
    if (!open) return;
    (async () => {
      try {
        const userData = await getFromIndexedDB("user-data");
        setFreeRemaining(tradesRemaining(userData));
      } catch { setFreeRemaining(Infinity); }
    })();
  }, [open]);
  const flash = (type, msg, ms = 3500) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), ms);
  };

  const reset = () => {
    setRows([]);
    setErrors([]);
    setFileName(null);
    setComputedCount(0);
    setStep(1);
  };

  const handleFile = (file) => {
    if (!file) return;
    setErrors([]);
    setRows([]);
    setFileName(file.name);
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: ({ data, meta }) => {
        // 1) must be a JournalX template, reject raw broker exports clearly
        const tpl = checkTemplate(meta?.fields || []);
        if (!tpl.ok) {
          const msg =
            tpl.reason === "unknown"
              ? `The column “${tpl.unknown[0]}” is not in our template. Copy your trades into the template from step 1 and upload that.`
              : tpl.reason === "missing"
                ? `The “symbol” or “direction” column is missing. Use the template from step 1.`
                : `This file has no columns. Use the template from step 1.`;
          setRows([]);
          setComputedCount(0);
          setErrors([msg]);
          return;
        }
        // 2) parse rows (P&L taken as-is if present; futures point values applied)
        const { errs, clean, computedCount } = parseImportRows(data);
        setErrors(errs);
        setRows(errs.length ? [] : clean);
        setComputedCount(computedCount);
        if (!errs.length && clean.length === 0) setErrors(["There are no trades in this file. Add a row for each one and upload it again."]);
      },
      error: () => setErrors(["This file could not be read. Save it as CSV and try again."]),
    });
  };

  const doImport = async () => {
    // resolve the journal: cookie → localStorage → first journal in cache
    let accountId =
      Cookies.get("accountId") ||
      (typeof window !== "undefined" && localStorage.getItem("jx-account-id"));
    if (!accountId) {
      try {
        const ud = await getFromIndexedDB("user-data");
        accountId = ud?.accounts?.[0]?._id || "";
      } catch {}
    }
    if (!accountId) return flash("danger", "No journal found, create a journal first");
    // persist so the rest of the app stays in sync
    Cookies.set("accountId", accountId, { expires: 365 });
    try { localStorage.setItem("jx-account-id", accountId); } catch {}

    setSaving(true);
    try {
      // the backend caps Free imports to the remaining monthly slots and skips
      // rows already logged (dedup) — we just send everything and read the result
      const res = await axios.post(
        `${API_BASE}/api/trades/bulk`,
        { accountId, trades: rows },
        { withCredentials: true },
      );
      const trades = res.data?.trades || [];

      // mirror imported trades to the tracking sheet (client-only, capped)
      trades.slice(0, 100).forEach((t) =>
        logTradeToSheet(tradeToSheetPayload(t, "csv-import")),
      );

      try {
        const userData = (await getFromIndexedDB("user-data")) || {};
        userData.trades = [...(userData.trades || []), ...trades];
        await saveToIndexedDB("user-data", userData);
      } catch (e) {
        console.error("IndexedDB sync failed:", e);
      }

      // one background Drive backup after the whole import (debounced, silent)
      scheduleAutoBackup();

      onImported?.(trades);
      flash(res.data?.imported ? "success" : "info", res.data?.message || `${trades.length} trades imported`);
      setTimeout(() => {
        reset();
        onClose?.();
      }, 1400);
    } catch (err) {
      console.error("Import failed:", err);
      // free monthly cap fully used → prompt upgrade
      if (err.response?.status === 403 && err.response?.data?.code === "LIMIT") {
        setUpgradeReason(err.response.data.message || "You've used your Free import allowance this month.");
        setShowUpgrade(true);
      } else {
        flash("danger", err.response?.data?.message || "Import failed, try again");
      }
    } finally {
      setSaving(false);
    }
  };

  const money = useMoney("");
  const n = rows.length;
  const plural = (x) => `${x} trade${x === 1 ? "" : "s"}`;
  const net = rows.reduce((a, r) => a + (Number(r.pnl) || 0), 0);
  const wins = rows.filter((r) => Number(r.pnl) > 0).length;
  const t = kind === "quick" ? QUICK_TEMPLATE : DETAILED_TEMPLATE;
  // needed by the reader: symbol and direction, plus a P&L or an entry price
  const required = ["symbol", "direction", kind === "quick" ? "pnl" : "entry"];
  const cols = t.columns.slice(0, 5);
  const day = (r) => {
    const d = new Date(r.closeTime || r.openTime || NaN);
    return Number.isNaN(d.getTime()) ? "No date" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  };

  return (
    <>
      <Window
        open={!!open} onClose={onClose} busy={saving} title="Import trades" onBack={step > 1 ? () => setStep(step - 1) : undefined}
        sub={["Step 1 of 3: get the template", "Step 2 of 3: upload your file", "Step 3 of 3: check and import"][step - 1]}
        foot={step === 1 ? (
          <>
            <span className={v.gap} />
            <button type="button" className="st-btn st-btn--sm" onClick={() => downloadTemplate(kind)}><Download size={18} aria-hidden="true" /> Get template</button>
            <button type="button" className="st-btn st-btn--sm st-btn--gold" onClick={() => setStep(2)}>I have my file</button>
          </>
        ) : step === 3 ? (
          <>
            <span className={v.gap} />
            <button type="button" className="st-btn st-btn--sm" onClick={() => setStep(2)} disabled={saving}>Other file</button>
            <button type="button" className="st-btn st-btn--sm st-btn--gold" onClick={doImport} disabled={saving || !n}>{saving ? "Importing…" : `Import ${plural(n)}`}</button>
          </>
        ) : null}
      >
        <Toast toast={toast} />
        <div className={v.stack}>
          {freeRemaining !== Infinity && (
            <p className={v.notice}>
              {freeRemaining > 0 ? `You can still log ${plural(freeRemaining)} this month on the Free plan. If the file has more, only the latest ${freeRemaining} are imported.` : "You have used this month's free trades. Pro has no limit."}
            </p>
          )}

          {step === 1 && (
            <>
              <div className={v.picks} role="group" aria-label="Template">
                {[["quick", "Only P&L", "Symbol, side and result. The quickest way to bring your history in."], ["detailed", "Entry and exit", "Prices, size, stops, setup and how it felt. We work out the P&L."]].map(([id, name, text]) => (
                  <button key={id} type="button" aria-pressed={kind === id} onClick={() => setKind(id)}><b>{name}</b><span>{text}</span></button>
                ))}
              </div>
              <div className={v.sheet}>
                <table>
                  <caption>{t.fileName}, with example rows to replace</caption>
                  <thead><tr>{cols.map((c) => <th key={c}>{c}{required.includes(c) && <i> needed</i>}</th>)}{t.columns.length > cols.length && <th>+{t.columns.length - cols.length} more</th>}</tr></thead>
                  <tbody>{t.rows.map((r, i) => <tr key={i}>{cols.map((c) => <td key={c}>{r[t.columns.indexOf(c)]}</td>)}<td /></tr>)}</tbody>
                </table>
              </div>
              <p className={v.quiet}>Direction is long or short. {kind === "quick" ? "P&L is after fees, with a minus for a loss." : "With an exit and a size too, we work out the P&L."} Write dates like 2026-06-01 14:30. Leave anything else empty if you don&apos;t track it.</p>
            </>
          )}

          {step === 2 && (
            <>
              <input ref={fileRef} type="file" accept=".csv,text/csv" hidden onChange={(e) => { handleFile(e.target.files?.[0]); e.target.value = ""; }} />
              <button
                type="button" className={v.drop} data-over={dragOver || undefined} onClick={() => fileRef.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setDragOver(true); }} onDragLeave={() => setDragOver(false)}
                onDrop={(e) => { e.preventDefault(); setDragOver(false); handleFile(e.dataTransfer.files?.[0]); }}
              >
                <Upload size={26} aria-hidden="true" />
                <b>{fileName ? "Choose another file" : "Choose your CSV file"}</b>
                <span>{fileName || "Or drop it here. Nothing is saved until you have checked it."}</span>
              </button>
              {errors.length > 0 && (
                <div className={v.errors} role="alert">
                  <b>Fix {errors.length === 1 ? "this" : `these ${errors.length} things`} and upload it again</b>
                  <ul>{errors.slice(0, 6).map((e) => <li key={e}>{e}</li>)}{errors.length > 6 && <li>And {errors.length - 6} more like these</li>}</ul>
                </div>
              )}
            </>
          )}

          {step === 3 && n > 0 && (
            <>
              <p className={v.big}><b>{plural(n)}</b> in {fileName}. {wins} won, net <b className={tone(net)}>{money.full(net, true)}</b>.</p>
              <div className={v.sheet}>
                <table>
                  <thead><tr><th>Symbol</th><th>Side</th><th>Date</th><th data-r="">P&amp;L</th></tr></thead>
                  <tbody>
                    {rows.slice(0, 8).map((r, i) => (
                      <tr key={i}><td><b>{r.symbol}</b></td><td>{String(r.direction).toLowerCase() === "long" ? "Long" : "Short"}</td><td>{day(r)}</td><td data-r="" className={tone(Number(r.pnl))}>{money.full(r.pnl, true)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className={v.quiet}>
                {n > 8 && `And ${n - 8} more. `}Trades you already logged are skipped.
                {computedCount > 0 && ` ${plural(computedCount)} had no P&L, so we worked it out from entry, exit and size. Add your platform's own P&L for exact numbers.`}
              </p>
            </>
          )}
        </div>
      </Window>
      <UpgradeSheet open={showUpgrade} onClose={() => setShowUpgrade(false)} title="You have used this month's free imports" reason={upgradeReason} />
    </>
  );
}
