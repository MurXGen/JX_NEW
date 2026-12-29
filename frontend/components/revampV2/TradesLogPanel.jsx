"use client";

/* Trades log: totals for the trades in view, filters, the list or table, and
   the windows a trade opens in. Row, table and menu are in app/TradeRows.jsx. */

import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { ChevronDown, Rows3, Search, Table2, Upload, X, SlidersHorizontal } from "lucide-react";
import Toast from "./Toast";
import ConfirmDialog from "./ConfirmDialog";
import UpgradeSheet from "./UpgradeSheet";
import { getPlanRules } from "@/utils/planRestrictions";
import TradeDetailsModal from "./TradeDetailsModal";
import ImportTradesModal from "./ImportTradesModal";
import ImageViewerModal from "./ImageViewerModal";
import LogTradeModal from "./LogTradeModal";
import { RowMenu, Tick, TradeRow, TradeTable, mistakesOf, nameOf, setupOf } from "@/components/app/TradeRows";
import { tone, useMoney } from "@/components/app/overviewParts";
import tl from "@/components/app/TradesLog.module.css";
import { generateShareCard } from "./shareCard";
import { ruleStatusOf } from "@/utils/tradeRules";
import { getFromIndexedDB, saveToIndexedDB } from "@/utils/indexedDB";
import { convertTrade } from "@/utils/fx";

const API_BASE = process.env.NEXT_PUBLIC_API_URL;
/* ---------- CSV export helper ---------- */
const exportCsv = (list, name = "journalx_trades") => {
  const header = "symbol,direction,entry,exit,size,pnl,closeTime,notes";
  const rows = list.map((t) =>
    [
      t.symbol || t.ticker || "",
      t.direction || "",
      t.avgEntryPrice || t.entryPrice || "",
      t.avgExitPrice || t.exitPrice || "",
      t.totalQuantity ?? "",
      t.pnl ?? "",
      t.closeTime || "",
      `"${String(t.learnings || t.notes || "").replace(/"/g, '""')}"`,
    ].join(","),
  );
  const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${name}_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
};

/* ================================================================ */
let lastIntent = null;

export default function TradesLogPanel({
  trades: tradesProp = [],
  currencySymbol = "$",
  fxRate = 1,
  usingDummy,
  onAddTrade,
  onTradesAdded,
  onTradesDeleted,
  onTradeUpdated,
  openImportSignal = 0,
  intent = null, // { id, mode: "open" | "edit", at } from the Overview
  onOpenTab,
}) {
  // Display trades are converted to the chosen display currency; NATIVE trades
  // are kept for editing (so a converted view can never corrupt a saved trade).
  const trades = useMemo(
    () => (fxRate === 1 ? tradesProp : tradesProp.map((t) => convertTrade(t, fxRate))),
    [tradesProp, fxRate],
  );
  const nativeById = useMemo(
    () => new Map(tradesProp.map((t) => [t._id, t])),
    [tradesProp],
  );
  // always edit the native (journal-currency) trade, never the converted one
  const openEdit = (t) => setEditTrade(nativeById.get(t?._id) || t);
  const [view, setView] = useState("cards");
  const [direction, setDirection] = useState("all");
  const [outcome, setOutcome] = useState("all");
  const [sort, setSort] = useState("newest");
  const [period, setPeriod] = useState("all"); // all | 7 | 30 | 90 days
  const [review, setReview] = useState("all"); // all | rules | mistakes | notes
  const [search, setSearch] = useState(""); // symbol / strategy search
  const [openTrade, setOpenTrade] = useState(null);
  const [showImport, setShowImport] = useState(false);
  // each intent is used once, even if this tab is left and opened again
  useEffect(() => {
    if (!intent || intent.at === lastIntent) return;
    lastIntent = intent.at;
    const hit = trades.find((t) => t._id === intent.id);
    if (!hit) return;
    if (intent.mode === "edit") setEditTrade(nativeById.get(hit._id) || hit);
    else setOpenTrade(hit);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intent]);
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState(new Set());
  // show screenshot thumbnails on the trade cards (persisted, cards view only)
  const [showFilters, setShowFilters] = useState(false); // phones: filters fold away
  const [showCardImages, setShowCardImages] = useState(true);
  useEffect(() => {
    try {
      const v = localStorage.getItem("jx-card-images");
      if (v != null) setShowCardImages(v === "1");
    } catch {}
  }, []);
  const toggleCardImages = () =>
    setShowCardImages((v) => {
      const n = !v;
      try { localStorage.setItem("jx-card-images", n ? "1" : "0"); } catch {}
      return n;
    });
  const money = useMoney(currencySymbol);
  const [toast, setToast] = useState(null);
  /* trades waiting for a yes before they are deleted */
  const [confirm, setConfirm] = useState(null);

  /* open the import modal when another panel (e.g. overview banner)
     requests it via the dashboard */
  useEffect(() => {
    if (openImportSignal > 0) setShowImport(true);
  }, [openImportSignal]);
  const [busy, setBusy] = useState(false);
  const [viewerTrade, setViewerTrade] = useState(null);
  const [editTrade, setEditTrade] = useState(null);
  const [showUpgrade, setShowUpgrade] = useState(false);
  // brief skeleton right after a log/edit reload, for a smooth hand-off
  const [booting, setBooting] = useState(false);
  useEffect(() => {
    let flagged = false;
    try { flagged = sessionStorage.getItem("jx-post-save") === "1"; } catch {}
    if (!flagged) return undefined;
    try { sessionStorage.removeItem("jx-post-save"); } catch {}
    setBooting(true);
    const id = setTimeout(() => setBooting(false), 750);
    return () => clearTimeout(id);
  }, []);
  // Free plan history window: trades older than this are locked (blurred)
  const [historyDays, setHistoryDays] = useState(Infinity);
  useEffect(() => {
    (async () => {
      try {
        const userData = await getFromIndexedDB("user-data");
        setHistoryDays(getPlanRules(userData).limits.historyDays);
      } catch { setHistoryDays(Infinity); }
    })();
  }, []);
  const historyCutoffMs = useMemo(() => (historyDays === Infinity ? -Infinity : Date.now() - historyDays * 864e5), [historyDays]);
  const flash = (type, msg, ms = 3000) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), ms);
  };

  const closed = useMemo(() => trades.filter((t) => t.closeTime), [trades]);

  /* ---- overtrading / tilt detector (wellness nudge) ----
     Anchored to the user's most recent activity (works on historical data):
     a burst of trades within an hour, an unusually heavy day, or a run of
     losses are all classic overtrading / revenge-trading signals. */
  const overtrading = useMemo(() => {
    const ts = trades
      .map((t) => new Date(t.closeTime || t.openTime).getTime())
      .filter((n) => !Number.isNaN(n))
      .sort((a, b) => a - b);
    if (ts.length < 4) return null;
    const last = ts[ts.length - 1];
    const within1h = ts.filter((x) => last - x <= 60 * 60 * 1000).length;

    const byDay = {};
    ts.forEach((x) => {
      const d = new Date(x);
      const k = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
      byDay[k] = (byDay[k] || 0) + 1;
    });
    const counts = Object.values(byDay);
    const avgDay = counts.reduce((a, b) => a + b, 0) / counts.length;
    const lk = (() => { const d = new Date(last); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); })();
    const lastDayCount = byDay[lk] || 0;

    const closedSorted = [...closed].sort((a, b) => new Date(a.closeTime) - new Date(b.closeTime));
    let lossStreak = 0;
    for (let i = closedSorted.length - 1; i >= 0; i--) {
      if ((Number(closedSorted[i].pnl) || 0) < 0) lossStreak++; else break;
    }

    const reasons = [];
    if (within1h >= 4) reasons.push(`${within1h} trades within an hour`);
    if (lastDayCount >= Math.max(6, Math.ceil(avgDay * 2.5))) reasons.push(`${lastDayCount} trades in a single day`);
    if (lossStreak >= 3) reasons.push(`${lossStreak} losses in a row`);
    if (!reasons.length) return null;
    return { reasons, severity: reasons.length };
  }, [trades, closed]);

  // dismiss the nudge for the rest of the day (kept gentle, not naggy)
  const [otDismissed, setOtDismissed] = useState(false);
  useEffect(() => {
    try {
      const today = new Date().toISOString().slice(0, 10);
      if (localStorage.getItem("jx-overtrade-dismissed") === today) setOtDismissed(true);
    } catch {}
  }, []);
  const dismissOt = () => {
    try { localStorage.setItem("jx-overtrade-dismissed", new Date().toISOString().slice(0, 10)); } catch {}
    setOtDismissed(true);
  };
  const showOvertrading = overtrading && !otDismissed;

  const filtered = useMemo(() => {
    let list = closed;
    if (direction !== "all") list = list.filter((t) => t.direction?.toLowerCase() === direction);
    if (period !== "all") list = list.filter((t) => new Date(t.closeTime).getTime() >= Date.now() - period * 864e5);
    if (review === "rules") list = list.filter((t) => ["no", "partial"].includes(ruleStatusOf(t)));
    if (review === "mistakes") list = list.filter((t) => mistakesOf(t).length);
    if (review === "notes") list = list.filter((t) => !String(t.learnings || t.notes || "").trim());
    if (outcome !== "all") {
      list = list.filter((t) => {
        const p = Number(t.pnl) || 0;
        return outcome === "win" ? p > 0 : outcome === "loss" ? p < 0 : p === 0;
      });
    }
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter((t) =>
        [t.symbol, t.ticker, setupOf(t)].some((v) => String(v || "").toLowerCase().includes(q)),
      );
    }
    const by = {
      newest: (a, b) => new Date(b.closeTime) - new Date(a.closeTime),
      oldest: (a, b) => new Date(a.closeTime) - new Date(b.closeTime),
      "pnl-high": (a, b) => (b.pnl || 0) - (a.pnl || 0),
      "pnl-low": (a, b) => (a.pnl || 0) - (b.pnl || 0),
    };
    return [...list].sort(by[sort]);
  }, [closed, direction, outcome, sort, search, period, review]);

  // Free keeps older trades but shows only the plan's history window
  const shown = useMemo(() => filtered.filter((t) => new Date(t.closeTime).getTime() >= historyCutoffMs), [filtered, historyCutoffMs]);
  const lockedList = filtered.length - shown.length;
  const byDate = sort === "newest" || sort === "oldest";
  const groups = useMemo(() => {
    if (!byDate) return [];
    const g = new Map();
    shown.forEach((t) => {
      const k = new Date(t.closeTime).toDateString();
      if (!g.has(k)) g.set(k, []);
      g.get(k).push(t);
    });
    return [...g.values()];
  }, [shown, byDate]);

  /* what the trades in view add up to, so a filter answers a question */
  const sum = useMemo(() => {
    const add = (l) => l.reduce((s, t) => s + (Number(t.pnl) || 0), 0);
    const wins = filtered.filter((t) => Number(t.pnl) > 0);
    const losses = filtered.filter((t) => Number(t.pnl) < 0);
    const broken = filtered.filter((t) => ["no", "partial"].includes(ruleStatusOf(t)));
    return {
      n: filtered.length, net: add(filtered), wins: wins.length, losses: losses.length,
      avgWin: wins.length ? add(wins) / wins.length : null, avgLoss: losses.length ? add(losses) / losses.length : null,
      tracked: filtered.some((t) => ruleStatusOf(t)), broken: broken.length, brokenNet: add(broken),
      best: filtered.length ? Math.max(...filtered.map((t) => Number(t.pnl) || 0)) : 0,
    };
  }, [filtered]);

  /* ---------- actions ---------- */
  const syncDeleteIndexedDB = async (ids) => {
    try {
      const userData = (await getFromIndexedDB("user-data")) || {};
      userData.trades = (userData.trades || []).filter((t) => !ids.includes(t._id));
      await saveToIndexedDB("user-data", userData);
    } catch (e) {
      console.error("IndexedDB sync failed:", e);
    }
  };

  const doDelete = async (ids) => {
    if (usingDummy) {
      setConfirm(null);
      return flash("danger", "These are sample trades. Log one of your own first.");
    }
    setBusy(true);
    try {
      await Promise.all(
        ids.map((id) =>
          axios.delete(`${API_BASE}/api/trades/delete`, {
            withCredentials: true,
            headers: { "x-trade-id": id },
          }),
        ),
      );
      await syncDeleteIndexedDB(ids);
      onTradesDeleted?.(ids);
      setSelected(new Set());
      setSelectMode(false);
      setOpenTrade(null);
      setConfirm(null);
      flash("success", `${ids.length > 1 ? `${ids.length} trades` : "Trade"} deleted`);
    } catch (err) {
      console.error("Delete failed:", err);
      flash("danger", "Could not delete, try again");
    } finally {
      setBusy(false);
    }
  };

  const doExport = (list) => {
    exportCsv(list, list.length > 1 ? "journalx_selected" : `journalx_${(list[0]?.symbol || "trade").replace(/\W/g, "")}`);
    flash("success", `${list.length > 1 ? `${list.length} trades` : "Trade"} exported`);
  };

  const askDelete = (list) => setConfirm(list);

  const shareCard = (t) => {
    try {
      generateShareCard(t, currencySymbol);
      flash("success", "Share image saved");
    } catch (e) {
      console.error(e);
      flash("danger", "Could not make the image, try again");
    }
  };

  const handleImagesChanged = (tradeId, images) => {
    onTradeUpdated?.({ _id: tradeId, images }, { partial: true });
    // keep the open details modal in sync so newly added/removed screenshots
    // show up immediately (and still show after the viewer is closed)
    setOpenTrade((prev) => (prev && prev._id === tradeId ? { ...prev, images } : prev));
  };

  const toggleSelect = (id) => {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const selectedTrades = shown.filter((t) => selected.has(t._id));
  const allSelected = shown.length > 0 && selectedTrades.length === shown.length;
  const allState = allSelected || (selectedTrades.length ? "mixed" : false);
  const toggleSelectAll = () => setSelected(allSelected ? new Set() : new Set(shown.map((t) => t._id)));
  const stopPicking = () => { setSelected(new Set()); setSelectMode(false); };
  const filtering = direction !== "all" || outcome !== "all" || period !== "all" || review !== "all" || !!search.trim();
  const filterCount = [direction, outcome, period, review].filter((v) => v !== "all").length + (sort !== "newest" ? 1 : 0);
  const clearFilters = () => { setDirection("all"); setOutcome("all"); setPeriod("all"); setReview("all"); setSearch(""); };
  const count = (n) => `${n} trade${n === 1 ? "" : "s"}`;

  const select = (label, value, set, options, base = "all") => (
    <span className={tl.pick} data-on={value !== base || undefined}>
      <select aria-label={label} value={value} onChange={(e) => set(e.target.value)}>
        {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
      <ChevronDown size={18} aria-hidden="true" />
    </span>
  );
  const menu = (t) => (
    <RowMenu name={nameOf(t)} onEdit={() => openEdit(t)} onExport={() => doExport([t])} onShare={() => shareCard(t)} onDelete={() => askDelete([t])} />
  );
  const row = (t, showDate) => (
    <TradeRow
      key={t._id} t={t} money={money} showDate={showDate} showImages={showCardImages} menu={menu(t)}
      picking={selectMode} picked={selected.has(t._id)} onPick={() => toggleSelect(t._id)}
      onOpen={() => setOpenTrade(t)} onImages={() => setViewerTrade(t)}
    />
  );
  const dayName = (v) => {
    const d = new Date(v);
    const back = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(v).setHours(0, 0, 0, 0)) / 864e5);
    const date = d.toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(d.getFullYear() !== new Date().getFullYear() && { year: "numeric" }) });
    return `${back === 0 ? "Today" : back === 1 ? "Yesterday" : d.toLocaleDateString("en-GB", { weekday: "long" })}, ${date}`;
  };

  return (
    <div className={`st st-over jxs ${tl.root}`}>
      <Toast toast={toast} />

      <header className={tl.top}>
        <div>
          <h1>Trades log</h1>
          <p data-tip={usingDummy ? undefined : ""}>{usingDummy ? "Sample trades, until you log your own." : "Open a trade to see what worked and what to change."}</p>
        </div>
        {!usingDummy && <button type="button" className="st-btn st-btn--sm" onClick={() => setShowImport(true)}><Upload size={18} aria-hidden="true" /> Import</button>}
      </header>

      {usingDummy && (
        <div className={tl.notice} data-kind="sample" role="note">
          <p>None of these trades are yours. They go away when you log or import one.</p>
          <div>
            <button type="button" className="st-link" onClick={onAddTrade}>Log a trade</button>
            <button type="button" className="st-link" onClick={() => setShowImport(true)}>Import trades</button>
          </div>
        </div>
      )}

      {!usingDummy && showOvertrading && (
        <div className={tl.notice} role="note">
          <p><b>Time for a break?</b> You had {overtrading.reasons.join(" and ")}.</p>
          <div>
            <button type="button" className="st-link" onClick={() => { dismissOt(); onOpenTab?.("blogs"); }}>Play a calming game</button>
            <button type="button" className="st-link" onClick={dismissOt}>Hide for today</button>
          </div>
        </div>
      )}

      <dl className={`${tl.sum} st-num`} aria-live="polite">
        <div data-tone={sum.net > 0 ? "win" : sum.net < 0 ? "loss" : "none"}>
          <dt>Net P&amp;L</dt>
          <dd><b className={tone(sum.net)}>{money.short(sum.net, true)}</b><span>{filtering ? `${sum.n} of ${count(closed.length)}` : count(sum.n)}</span></dd>
        </div>
        <div data-tone="gold">
          <dt>Win rate</dt>
          <dd><b>{sum.n ? `${Math.round((sum.wins / sum.n) * 100)}%` : "–"}</b><span>{sum.wins} won, {sum.losses} lost</span></dd>
        </div>
        <div data-tone="plan">
          <dt>Average win</dt>
          <dd><b>{sum.avgWin === null ? "–" : money.short(sum.avgWin)}</b><span>{sum.avgLoss === null ? "No losses" : `Average loss ${money.short(Math.abs(sum.avgLoss))}`}</span></dd>
        </div>
        {sum.tracked ? (
          <div data-tone={sum.broken ? "loss" : "win"}>
            <dt>Broke your rules</dt>
            <dd><b>{count(sum.broken)}</b><span>{sum.broken ? `${money.short(sum.brokenNet, true)} in total` : "None here"}</span></dd>
          </div>
        ) : (
          <div data-tone="win">
            <dt>Best trade</dt>
            <dd><b>{sum.n ? money.short(sum.best, true) : "–"}</b><span>Answer the rules question to see what breaking them costs</span></dd>
          </div>
        )}
      </dl>

      <div className={tl.bar} data-open={showFilters || undefined}>
        <div className={tl.search} role="search">
          <Search size={20} aria-hidden="true" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Symbol or setup" aria-label="Search by symbol or setup" />
          {search && <button type="button" aria-label="Clear search" onClick={() => setSearch("")}><X size={18} aria-hidden="true" /></button>}
        </div>
        <button type="button" className={tl.filterBtn} aria-expanded={showFilters} data-on={filterCount > 0 || undefined} aria-label={filterCount ? `Filters, ${filterCount} on` : "Filters"} onClick={() => setShowFilters(!showFilters)}>
          <SlidersHorizontal size={19} aria-hidden="true" />{filterCount > 0 && <span>{filterCount}</span>}
        </button>
        <div className={tl.tools}>
          <div className={tl.view} role="group" aria-label="View">
            {[["cards", "List", Rows3], ["table", "Table", Table2]].map(([id, text, Icon]) => (
              <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)}><Icon size={18} aria-hidden="true" /> <span>{text}</span></button>
            ))}
          </div>
          {view === "cards" && <button type="button" className={tl.toggle} aria-pressed={showCardImages} onClick={toggleCardImages}>Images</button>}
          <button type="button" className={tl.toggle} aria-pressed={selectMode} onClick={() => { setSelectMode(!selectMode); setSelected(new Set()); setShowFilters(false); }}>Select</button>
        </div>
        <div className={tl.filters} role="group" aria-label="Filter and sort">
          {select("Dates", period, setPeriod, [["all", "Any date"], ["7", "Last 7 days"], ["30", "Last 30 days"], ["90", "Last 90 days"]])}
          {select("Result", outcome, setOutcome, [["all", "Wins and losses"], ["win", "Wins"], ["loss", "Losses"], ["breakeven", "Breakeven"]])}
          {select("Side", direction, setDirection, [["all", "Long and short"], ["long", "Long"], ["short", "Short"]])}
          {select("Review", review, setReview, [["all", "Reviewed or not"], ["rules", "Broke a rule"], ["mistakes", "Has a mistake"], ["notes", "No notes yet"]])}
          {select("Sort", sort, setSort, [["newest", "Newest first"], ["oldest", "Oldest first"], ["pnl-high", "Best first"], ["pnl-low", "Worst first"]], "newest")}
          {filtering && <button type="button" className={`st-link ${tl.clear}`} onClick={clearFilters}>Clear filters</button>}
        </div>
      </div>

      {booting ? (
        <div className={tl.days} aria-label="Loading trades">{[0, 1, 2, 3, 4].map((i) => <div key={i} className={tl.wait} />)}</div>
      ) : (
        <>
          {!filtered.length && (
            <div className={tl.empty}>
              <h2>{filtering ? "No trades match" : "No closed trades yet"}</h2>
              <p>{filtering ? "Nothing in this journal fits all of these filters." : "A trade shows up here once it has an exit or a P&L."}</p>
              {filtering && <button type="button" className="st-btn st-btn--sm" onClick={clearFilters}>Clear filters</button>}
            </div>
          )}
          {shown.length > 0 && (view === "table" ? (
            <TradeTable
              list={shown} money={money} picking={selectMode} picked={selected} onPick={(t) => toggleSelect(t._id)} all={allState} onAll={toggleSelectAll}
              onOpen={setOpenTrade} onImages={setViewerTrade} menu={menu}
            />
          ) : byDate ? (
            <div className={tl.days}>
              {groups.map((list) => {
                const net = list.reduce((s, t) => s + (Number(t.pnl) || 0), 0);
                const w = list.filter((t) => Number(t.pnl) > 0).length;
                return (
                  <section key={list[0].closeTime} className={tl.day} data-day={tone(net) || undefined}>
                    <header>
                      <h2 className={tl.dayName}>{dayName(list[0].closeTime)}</h2>
                      <span>{list.length > 1 ? `${count(list.length)}, ${w} won` : "1 trade"}</span>
                      {list.length > 1 && <b className={`st-num ${tone(net)}`}>{money.full(net, true)}</b>}
                    </header>
                    <ul className={tl.list}>{list.map((t) => row(t))}</ul>
                  </section>
                );
              })}
            </div>
          ) : <ul className={tl.list}>{shown.map((t) => row(t, true))}</ul>)}
          {lockedList > 0 && (
            <div className={tl.lock}>
              <div>
                <h2 className={tl.lockTitle}>{lockedList} older trade{lockedList === 1 ? " is" : "s are"} safe but hidden</h2>
                <p>The Free plan shows the last {historyDays} days. Pro shows your whole history.</p>
              </div>
              <button type="button" className="st-btn st-btn--sm" onClick={() => setShowUpgrade(true)}>See Pro</button>
            </div>
          )}
        </>
      )}

      {selectMode && (
        <div className={tl.bulk} role="region" aria-label="Selected trades">
          <Tick on={allState} label="Select all" onChange={toggleSelectAll} />
          <p aria-live="polite">{selectedTrades.length ? <><b>{selectedTrades.length} selected</b>, {money.short(selectedTrades.reduce((s, t) => s + (Number(t.pnl) || 0), 0), true)}</> : `Pick trades, or tick to select all ${shown.length}`}</p>
          <button type="button" className="st-btn st-btn--sm" disabled={!selectedTrades.length} onClick={() => doExport(selectedTrades)}>Export</button>
          <button type="button" className={`st-btn st-btn--sm ${tl.bad}`} disabled={!selectedTrades.length} onClick={() => askDelete(selectedTrades)}>Delete</button>
          <button type="button" className="st-btn st-btn--sm" onClick={stopPicking}>Done</button>
        </div>
      )}

      {/* Trade details */}
      <TradeDetailsModal
        open={!!openTrade}
        trade={openTrade}
        currencySymbol={currencySymbol}
        onClose={() => setOpenTrade(null)}
        onEdit={(t) => { setOpenTrade(null); openEdit(t); }}
        onDelete={(t) => askDelete([t])}
        onImageClick={(t) => setViewerTrade(t)}
        all={closed}
        list={shown}
        onStep={setOpenTrade}
        native={nativeById.get(openTrade?._id)}
        converted={fxRate !== 1}
      />

      {/* Edit trade, prefilled log modal (native journal currency; falls back
          to jx-base-currency, never the converted display currency) */}
      <LogTradeModal
        live
        open={!!editTrade}
        initialTrade={editTrade}
        currentAccountId={editTrade?.accountId}
        onClose={() => setEditTrade(null)}
        onSaved={(trade, meta) => {
          if (meta?.updated) onTradeUpdated?.(trade);
          else onTradesAdded?.([trade]);
        }}
      />

      {/* Screenshot viewer + CRUD */}
      <ImageViewerModal
        open={!!viewerTrade}
        trade={viewerTrade}
        onClose={() => setViewerTrade(null)}
        onImagesChanged={handleImagesChanged}
      />

      {/* Import trades */}
      <ImportTradesModal
        open={showImport}
        onClose={() => setShowImport(false)}
        onImported={(newTrades) => onTradesAdded?.(newTrades)}
      />

      <UpgradeSheet
        open={showUpgrade}
        onClose={() => setShowUpgrade(false)}
        title="Unlock your full history"
        reason={`Free shows the last ${historyDays} days of trades. Upgrade to Pro to see everything.`}
      />

      <ConfirmDialog
        open={!!confirm} loading={busy} variant="danger" confirmLabel="Delete"
        title={confirm?.length > 1 ? `Delete ${confirm.length} trades?` : "Delete this trade?"}
        message={`${confirm?.length > 1 ? "The trades and their screenshots are" : "The trade and its screenshots are"} removed for good. This cannot be undone.`}
        onClose={() => !busy && setConfirm(null)}
        onConfirm={() => doDelete(confirm.map((t) => t._id))}
      />
    </div>
  );
}
