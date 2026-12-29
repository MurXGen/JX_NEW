"use client";

/* Download trades and totals as CSV or PDF (made in the browser), or import a CSV. */

import { useMemo, useState } from "react";
import { Check, Upload } from "lucide-react";
import { ruleStatusOf } from "@/utils/tradeRules";
import d from "@/components/app/Data.module.css";
import v from "@/components/app/TradeWindows.module.css";
import Toast from "./Toast";
import ImportTradesModal from "./ImportTradesModal";

const WHAT = [
  { id: "logs", title: "Every trade", sub: "Prices, size, P&L, setup, rules and notes" },
  { id: "analytics", title: "Totals", sub: "Win rate, net P&L, average, best and worst" },
  { id: "bysymbol", title: "P&L by symbol", sub: "Trades, wins and P&L for each one" },
];

const RANGES = [
  { label: "Last 7 days", days: 7 },
  { label: "Last 30 days", days: 30 },
  { label: "Last 90 days", days: 90 },
  { label: "All time", days: null },
];

const RECENT_KEY = "jx-recent-exports";

/* ---- data builders ---- */
const buildStats = (list) => {
  const wins = list.filter((t) => t.pnl > 0);
  const losses = list.filter((t) => t.pnl < 0);
  const net = list.reduce((s, t) => s + (Number(t.pnl) || 0), 0);
  return {
    total: list.length,
    wins: wins.length,
    losses: losses.length,
    winRate: list.length ? ((wins.length / list.length) * 100).toFixed(1) : "0",
    net: net.toFixed(2),
    avgWin: wins.length ? (wins.reduce((s, t) => s + t.pnl, 0) / wins.length).toFixed(2) : "0",
    avgLoss: losses.length ? (losses.reduce((s, t) => s + t.pnl, 0) / losses.length).toFixed(2) : "0",
    best: list.length ? Math.max(...list.map((t) => Number(t.pnl) || 0)).toFixed(2) : "0",
    worst: list.length ? Math.min(...list.map((t) => Number(t.pnl) || 0)).toFixed(2) : "0",
  };
};

const bySymbol = (list) => {
  const m = new Map();
  list.forEach((t) => {
    const s = t.symbol || t.ticker || "—";
    if (!m.has(s)) m.set(s, { pnl: 0, n: 0, w: 0 });
    const e = m.get(s);
    e.pnl += Number(t.pnl) || 0;
    e.n++;
    if (t.pnl > 0) e.w++;
  });
  return [...m.entries()].sort((a, b) => b[1].pnl - a[1].pnl);
};

// "Yes 4/4" | "Partial 2/4" | "No 0/4" (or plain Yes/No without a checklist)
const rulesCell = (t) => {
  const st = ruleStatusOf(t);
  if (!st) return "";
  const word = { yes: "Yes", partial: "Partial", no: "No" }[st];
  const c = Array.isArray(t.ruleChecks) ? t.ruleChecks : [];
  return c.length ? `${word} ${c.filter((x) => x.checked).length}/${c.length}` : word;
};
const logRows = (list) =>
  list.map((t) => [
    t.symbol || t.ticker || "",
    t.direction || "",
    t.avgEntryPrice || t.entryPrice || "",
    t.avgExitPrice || t.exitPrice || "",
    t.totalQuantity ?? "",
    Number(t.pnl || 0).toFixed(2),
    t.strategy || (t.reason || [])[0] || "",
    t.closeTime ? new Date(t.closeTime).toLocaleDateString("en-GB") : "",
    rulesCell(t),
    String(t.learnings || t.notes || "").replace(/\n/g, " "),
  ]);

export default function ImportExportPanel({ trades = [], onImported }) {
  const [selected, setSelected] = useState(["logs", "analytics"]);
  const [range, setRange] = useState("Last 30 days");
  const [format, setFormat] = useState("CSV");
  const [showImport, setShowImport] = useState(false);
  const [dropped, setDropped] = useState(null); // a CSV dropped on the import card
  const [recent, setRecent] = useState(() => {
    try { return JSON.parse(localStorage.getItem(RECENT_KEY) || "[]"); } catch { return []; }
  });
  const [toast, setToast] = useState(null);
  const flash = (type, msg, ms = 3000) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), ms);
  };

  const toggle = (id) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const filtered = useMemo(() => {
    const closed = trades.filter((t) => t.closeTime);
    const days = RANGES.find((r) => r.label === range)?.days;
    if (!days) return closed;
    const from = Date.now() - days * 864e5;
    return closed.filter((t) => new Date(t.closeTime).getTime() >= from);
  }, [trades, range]);

  const rememberExport = (name, size) => {
    const next = [{ name, meta: `${new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}, ${size}` }, ...recent].slice(0, 5);
    setRecent(next);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  };

  /* ---- CSV ---- */
  const downloadCsv = () => {
    const parts = [];
    if (selected.includes("logs")) {
      parts.push("TRADE LOGS");
      parts.push("symbol,direction,entry,exit,size,pnl,strategy,date,followedPlan,notes");
      logRows(filtered).forEach((r) => parts.push(r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")));
      parts.push("");
    }
    if (selected.includes("analytics")) {
      const s = buildStats(filtered);
      parts.push("ANALYTICS SUMMARY");
      parts.push("metric,value");
      Object.entries({ "Total trades": s.total, Wins: s.wins, Losses: s.losses, "Win rate %": s.winRate, "Net P&L": s.net, "Avg win": s.avgWin, "Avg loss": s.avgLoss, "Best trade": s.best, "Worst trade": s.worst }).forEach(([m, v]) => parts.push(`${m},${v}`));
      parts.push("");
    }
    if (selected.includes("bysymbol")) {
      parts.push("P&L BY SYMBOL");
      parts.push("symbol,trades,wins,pnl");
      bySymbol(filtered).forEach(([s, e]) => parts.push(`${s},${e.n},${e.w},${e.pnl.toFixed(2)}`));
    }
    const csv = parts.join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const name = `journalx_export_${new Date().toISOString().slice(0, 10)}.csv`;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    URL.revokeObjectURL(a.href);
    rememberExport(name, `${Math.max(1, Math.round(blob.size / 1024))} KB`);
  };

  /* ---- PDF (jspdf + autotable) ---- */
  const downloadPdf = async () => {
    const { default: jsPDF } = await import("jspdf");
    const { default: autoTable } = await import("jspdf-autotable");
    const doc = new jsPDF();
    const yellow = [240, 185, 11];

    /* brand header */
    doc.setFillColor(...yellow);
    doc.rect(0, 0, 210, 18, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(30, 35, 41);
    doc.text("JournalX trading report", 14, 12);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(`${range}, made on ${new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}`, 14, 25);

    let y = 32;

    if (selected.includes("analytics")) {
      const s = buildStats(filtered);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.text("Analytics summary", 14, y);
      autoTable(doc, {
        startY: y + 3,
        head: [["Metric", "Value"]],
        body: [
          ["Total trades", s.total], ["Wins / Losses", `${s.wins} / ${s.losses}`],
          ["Win rate", `${s.winRate}%`], ["Net P&L", s.net],
          ["Avg win / loss", `${s.avgWin} / ${s.avgLoss}`],
          ["Best / worst trade", `${s.best} / ${s.worst}`],
        ],
        theme: "grid",
        headStyles: { fillColor: yellow, textColor: [30, 35, 41], fontStyle: "bold" },
        styles: { fontSize: 9 },
        margin: { left: 14, right: 14 },
      });
      y = doc.lastAutoTable.finalY + 10;
    }

    if (selected.includes("bysymbol")) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.text("P&L by symbol", 14, y);
      autoTable(doc, {
        startY: y + 3,
        head: [["Symbol", "Trades", "Wins", "P&L"]],
        body: bySymbol(filtered).map(([s, e]) => [s, e.n, e.w, e.pnl.toFixed(2)]),
        theme: "grid",
        headStyles: { fillColor: yellow, textColor: [30, 35, 41], fontStyle: "bold" },
        styles: { fontSize: 9 },
        margin: { left: 14, right: 14 },
      });
      y = doc.lastAutoTable.finalY + 10;
    }

    if (selected.includes("logs")) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.text("Trade logs", 14, y);
      autoTable(doc, {
        startY: y + 3,
        head: [["Symbol", "Side", "Entry", "Exit", "Size", "P&L", "Strategy", "Date", "Rules", "Notes"]],
        body: logRows(filtered),
        theme: "striped",
        headStyles: { fillColor: yellow, textColor: [30, 35, 41], fontStyle: "bold" },
        styles: { fontSize: 7.5, cellPadding: 1.5 },
        columnStyles: { 9: { cellWidth: 45 } },
        margin: { left: 14, right: 14 },
      });
    }

    /* footer */
    const pages = doc.getNumberOfPages();
    for (let i = 1; i <= pages; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setTextColor(112, 122, 138);
      doc.text(`journalx.app, page ${i} of ${pages}`, 105, 292, { align: "center" });
    }

    const name = `journalx_report_${new Date().toISOString().slice(0, 10)}.pdf`;
    doc.save(name);
    rememberExport(name, "PDF");
  };

  const doDownload = async () => {
    if (!selected.length) return flash("danger", "Pick at least one thing to include");
    if (!filtered.length) return flash("danger", "There are no closed trades in this period");
    try {
      if (format === "CSV") downloadCsv();
      else await downloadPdf();
      flash("success", `${format} downloaded`);
    } catch (e) {
      console.error(e);
      flash("danger", "Could not make the file, try again");
    }
  };

  const clearRecent = () => { setRecent([]); try { localStorage.removeItem(RECENT_KEY); } catch {} };
  const n = filtered.length;

  return (
    <div className={`st st-over jxs ${d.root}`}>
      <Toast toast={toast} />
      <header>
        <h1>Import and export</h1>
        <p>Your trades are yours. Take them out as a file, or bring old ones in.</p>
      </header>

      <div className={d.split}>
        <section className={d.card} aria-labelledby="ie-out">
          <h2 id="ie-out" className={d.title}>Download your trades</h2>
          <ul className={d.opts}>
            {WHAT.map(({ id, title, sub }) => {
              const on = selected.includes(id);
              return (
                <li key={id}>
                  <button type="button" role="checkbox" aria-checked={on} onClick={() => toggle(id)}>
                    <i aria-hidden="true">{on && <Check size={15} strokeWidth={3} />}</i>
                    <span><b>{title}</b><small>{sub}</small></span>
                  </button>
                </li>
              );
            })}
          </ul>
          <div className={d.group}>
            <span>Trades from</span>
            <div className={d.seg} data-n="4" role="group" aria-label="Trades from">
              {RANGES.map((r) => <button key={r.label} type="button" aria-pressed={range === r.label} onClick={() => setRange(r.label)}>{r.label}</button>)}
            </div>
          </div>
          <div className={d.group}>
            <span>File type</span>
            <div className={d.seg} data-long="" role="group" aria-label="File type">
              {[["CSV", "CSV for Excel or Sheets"], ["PDF", "PDF to read or print"]].map(([f, name]) => <button key={f} type="button" aria-pressed={format === f} onClick={() => setFormat(f)}>{name}</button>)}
            </div>
          </div>
          <div className={d.go}>
            <button type="button" className="st-btn st-btn--gold" onClick={doDownload} disabled={!selected.length || !n}>{n ? `Download ${n} trade${n === 1 ? "" : "s"}` : "Download"}</button>
            {(!n || !selected.length) && <p className={d.quiet}>{!n ? "There are no closed trades in this period." : "Tick at least one thing to include."}</p>}
          </div>
        </section>

        <div className={d.side}>
          <section className={d.card} aria-labelledby="ie-in">
            <div>
              <h2 id="ie-in" className={d.title}>Bring trades in</h2>
              <p className={d.quiet}>Copy your history into our template and upload it. You check every trade before it is saved.</p>
            </div>
            <button
              type="button" className={v.drop} onClick={() => { setDropped(null); setShowImport(true); }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); setDropped(e.dataTransfer.files?.[0] || null); setShowImport(true); }}
            >
              <Upload size={24} aria-hidden="true" />
              <b>Import trades</b>
              <span>Or drop a CSV here</span>
            </button>
          </section>

          {recent.length > 0 && (
            <section className={d.plain} aria-labelledby="ie-rec">
              <div className={d.head}>
                <h2 id="ie-rec" className={d.title}>Recent downloads</h2>
                <button type="button" className="st-link" onClick={clearRecent}>Clear list</button>
              </div>
              <ul className={d.list}>{recent.map((f, i) => <li key={`${f.name}-${i}`}><span>{f.name}<br /><small>{f.meta}</small></span></li>)}</ul>
            </section>
          )}
        </div>
      </div>

      <ImportTradesModal
        open={showImport} file={dropped} onClose={() => { setShowImport(false); setDropped(null); }}
        onImported={(newTrades) => { onImported?.(newTrades); flash("success", `${newTrades?.length || 0} trades imported`); }}
      />
    </div>
  );
}
