"use client";

/* Log or edit a trade. Symbol, side and result come first; everything else is a
   short row that opens when wanted and remembers being open. The values and the
   request are the same ones the older form sent. */

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import Cookies from "js-cookie";
import { ArrowDownUp, ChevronDown, ClipboardPaste, Copy } from "lucide-react";

import Window from "@/components/app/Window";
import {
  Arrange, Chips, Choice, Field, JournalList, Row, Scale, Shots, Timing, Unit, durationText, l,
} from "@/components/app/LogParts";
import { symbolTone, useMoney } from "@/components/app/overviewParts";
import ChartAnnotator from "./ChartAnnotator";
import QuickFillChips from "./QuickFillChips";
import VoiceNoteRecorder from "./VoiceNoteRecorder";
import { pushRecentSymbol, readRecentSymbols } from "@/utils/recentSymbols";
import UpgradeSheet from "./UpgradeSheet";
import { RulesChecklist, useTradingRules } from "./TradingRules";
import { ruleStatusOf } from "@/utils/tradeRules";
import Toast from "./Toast";
import { getFromIndexedDB, saveToIndexedDB } from "@/utils/indexedDB";
import { getCurrencySymbol } from "@/utils/currencySymbol";
import { hasLiveCandles } from "@/utils/livePrice";
import { canAddTrade, canChartLog, getPlanRules, tradesRemaining } from "@/utils/planRestrictions";
import useBeforeUnload from "@/utils/useBeforeUnload";
import { logTradeToSheet, tradeToSheetPayload } from "@/utils/tradeSheetLog";
import { scheduleAutoBackup } from "@/utils/driveBackup";

const API_BASE = process.env.NEXT_PUBLIC_API_URL;

/* Section order: set per mode with "Arrange", kept in the profile
   (`logSectionOrder`) and mirrored into IndexedDB. */
const DEFAULT_SECTION_ORDER = {
  quick: ["asset", "result", "timing", "edge", "psychology", "screenshots", "note"],
  detailed: ["asset", "chart", "entryexit", "risk", "timing", "edge", "psychology", "screenshots", "notes"],
};
const SECTION_NAMES = {
  asset: "Symbol and side", chart: "Mark it on a chart", result: "Result", entryexit: "Entry, exit and size",
  risk: "Stop and target", timing: "When", edge: "Setup", psychology: "How it felt",
  screenshots: "Screenshots", notes: "Notes", note: "Notes",
};

/* keep a saved order valid against the current defaults: drop unknown ids,
   keep the user's sequence, then append any new sections at the end. */
function mergeSectionOrder(saved, defaults) {
  if (!Array.isArray(saved) || !saved.length) return [...defaults];
  const allowed = new Set(defaults);
  const out = saved.filter((id) => allowed.has(id));
  defaults.forEach((id) => {
    if (!out.includes(id)) out.push(id);
  });
  return out;
}

/* ---------------- constants & helpers ---------------- */

const DEFAULT_STRATEGIES = [
  "Breakout",
  "Pullback",
  "Reversal",
  "Range",
  "Trend-follow",
  "News",
];
const DEFAULT_EMOTIONS = ["Calm", "Confident", "FOMO", "Revenge", "Hesitant"];

/* User's tradable symbols are managed in localStorage so they can add/remove
   their own list. Seeded with a few common markets on first use. */
const SYMBOLS_KEY = "jx-symbols";
const DEFAULT_SYMBOLS = [
  "BTC/USDT",
  "ETH/USDT",
  "SOL/USDT",
  "XAU/USD",
  "EUR/USD",
  "NIFTY",
  "AAPL",
  "TSLA",
];
const readStoredSymbols = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(SYMBOLS_KEY) || "null");
    if (Array.isArray(raw) && raw.length) return raw;
  } catch {}
  return null;
};
const writeStoredSymbols = (list) => {
  try {
    localStorage.setItem(SYMBOLS_KEY, JSON.stringify(list));
  } catch {}
};

const TIMEFRAMES = ["1m", "5m", "15m", "1H", "4H", "1D"];
const MISTAKES = [
  "None",
  "Moved stop",
  "Oversized",
  "No stop",
  "Chased entry",
  "Exited early",
];
const MAX_IMAGES = 4;
const MAX_BYTES = 10 * 1024 * 1024;

const EMPTY = {
  symbol: "",
  direction: "long",
  entry: "",
  exit: "",
  size: "",
  sizeUnit: "asset",
  leverage: "",
  feeValue: "",
  feeUnit: "percent",
  stopLoss: "",
  takeProfit: "",
  entryTime: "",
  exitTime: "",
  // Simple timing: log just a duration (mins/hours) on a chosen date instead
  // of full entry/exit timestamps. Date is optional → defaults to today.
  useDuration: false,
  durationVal: "",
  durationUnit: "min", // "min" | "hour"
  tradeDate: "",
  strategy: null,
  market: null,
  timeframe: null,
  tfCustom: "",
  confidence: 0,
  emotion: null,
  followedPlan: false,
  mistakes: [],
  screenshots: [],
  notes: "",
  logMethod: "pnl",
  netPnl: "",
};

const fmt = (v, d = 2) =>
  Number(v).toLocaleString(undefined, { maximumFractionDigits: d });
/* Stable snapshot of the form for "unsaved changes" detection. Screenshots
   hold File objects (not JSON-serialisable) so we compare their count only. */
const serializeForm = (f) =>
  JSON.stringify({ ...f, screenshots: (f?.screenshots || []).length });

const plainSymbol = (s) => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
/* An unsaved new trade is kept for a day, so a reload, an upgrade or a closed
   tab does not lose it. Screenshots and voice notes cannot be kept this way. */
const DRAFT = "jx-log-draft";
const readDraft = (accounts) => {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT));
    const mine = !accounts.length || accounts.some((a) => a._id === d?.accountId);
    return d?.form && mine && Date.now() - d.at < 864e5 ? d : null;
  } catch { return null; }
};
const writeDraft = (d) => { try { if (d) localStorage.setItem(DRAFT, JSON.stringify(d)); else localStorage.removeItem(DRAFT); } catch {} };
const OPEN_KEY = "jx-log-open"; // which optional rows stay open
const p2 = (n) => String(n).padStart(2, "0");
const nowLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`;
};

/* Sample JSON we ask users to fill (also shown as a copyable example) and the
   ChatGPT deep-link that pre-loads the instructions so they can paste a
   screenshot / type their trade and get back JSON only. */
const TRADE_JSON_SAMPLE = `{
  "symbol": "BTCUSDT",
  "direction": "long",
  "size": 0.5,
  "entry": 61000,
  "exit": 62250,
  "fees": 3.2,
  "pnl": 621.8,
  "openTime": "2026-08-12T09:30",
  "closeTime": "2026-08-12T11:05",
  "notes": "broke out of range, trailed the stop"
}`;

const CHATGPT_JSON_PROMPT = `You are a trade-log parser for a trading journal. I will give you my trade in ONE of two ways: (A) I attach a screenshot of the trade from my broker/exchange, or (B) I type it out in plain words. Read whichever I give you and reply with ONLY one JSON object, no explanation, no markdown, no code fences, matching exactly these keys:

{
  "symbol": "ticker, e.g. BTCUSDT",
  "direction": "long or short",
  "size": number (position size in units of the asset),
  "entry": number (average entry price),
  "exit": number (average exit price),
  "fees": number (total fees/commission in account currency, 0 if unknown),
  "pnl": number (net profit or loss in account currency, optional),
  "openTime": "YYYY-MM-DDTHH:mm 24-hour, optional",
  "closeTime": "YYYY-MM-DDTHH:mm 24-hour, optional",
  "notes": "short free text, optional"
}

Rules: output valid JSON only. Use null for anything you can't find. "direction" must be exactly "long" or "short". Numbers must be plain (no currency symbols, no commas). Times must be 24-hour local time in YYYY-MM-DDTHH:mm; if I give a start time plus a duration (e.g. "10am, 2h"), set openTime to the start and closeTime to start + duration. Do not add extra keys or any text before/after the JSON.

HOW I MIGHT GIVE IT TO YOU, EXAMPLES:

Example A (I attach a screenshot): I paste an image of my position/order history. Read the ticker, side, size, entry & exit prices, fees and P&L straight off the image.

Example B (I type it): "BTCUSDT 10am IST, 2h, long, 0.5 size, entry 61000 exit 62250"
Your reply for Example B:
{
  "symbol": "BTCUSDT",
  "direction": "long",
  "size": 0.5,
  "entry": 61000,
  "exit": 62250,
  "fees": 0,
  "pnl": 625,
  "openTime": "2026-08-12T10:00",
  "closeTime": "2026-08-12T12:00",
  "notes": null
}

Now here is my trade (screenshot or text below):`;

const CHATGPT_JSON_URL = `https://chatgpt.com/?q=${encodeURIComponent(CHATGPT_JSON_PROMPT)}`;

/* ================================================================
   LogTradeModal, wired to POST /api/trades/addd.
   Quick & Detailed share one modal frame (same width/height) and
   one trades collection; tradeStatus differs.
   ================================================================ */
/* map an existing trade → form state (edit mode) */
const toLocal = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`;
};

const tradeToForm = (t) => {
  const tf = t.timeframe || "";
  const isStd = TIMEFRAMES.includes(tf);
  return {
    ...EMPTY,
    symbol: t.symbol || "",
    direction: t.direction || "long",
    entry: t.avgEntryPrice || t.entries?.[0]?.price || "",
    exit: t.avgExitPrice || t.exits?.[0]?.price || "",
    // Reload the size in the SAME unit it was entered: cash trades store the
    // cash value in quantityUSD; asset trades store units in totalQuantity.
    // (Loading totalQuantity for a cash trade showed the huge asset quantity.)
    size:
      (t.sizeUnit === "usd"
        ? t.quantityUSD ?? t.totalQuantity
        : t.totalQuantity) ?? "",
    sizeUnit: t.sizeUnit || "asset",
    leverage: t.leverage && t.leverage !== 1 ? t.leverage : "",
    feeValue: t.openFeeValue || "",
    feeUnit: t.feeType === "currency" ? "currency" : "percent",
    stopLoss: t.avgSLPrice || t.sls?.[0]?.price || "",
    takeProfit: t.avgTPPrice || t.tps?.[0]?.price || "",
    entryTime: toLocal(t.openTime),
    exitTime: toLocal(t.closeTime),
    strategy: t.strategy || t.reason?.[0] || null,
    market: t.marketCondition || null,
    timeframe: tf ? (isStd ? tf : "custom") : null,
    tfCustom: !isStd && tf ? tf.replace(/\D/g, "") : "",
    confidence: Number(t.confidence) || 0,
    emotion: t.emotion || null,
    followedPlan: ruleStatusOf(t) === "yes",
    mistakes: t.mistakes || [],
    // load already-saved screenshots so edits (add/remove) start from the real
    // set; these have a url + sizeKB but no `file` (nothing to re-upload).
    screenshots: (t.images || [])
      .filter((i) => i?.url)
      .map((i) => ({ name: i.name || "screenshot", url: i.url, sizeKB: i.sizeKB || 0, existing: true })),
    notes: t.learnings || "",
    netPnl: t.pnl ?? "",
  };
};

export default function LogTradeModal({
  open,
  onClose,
  onSaved,
  onSubmit,
  initialTrade = null,
  currentAccountId = null,
  currencySymbol,
  onNoJournal,
  accounts = [],
  currentBalances = {},
  accountSymbols = {},
  // the page updates its own trades from onSaved, so no reload is needed
  live = false,
}) {
  const isEdit = !!initialTrade?._id;
  // Currency the user is logging in, prefer the prop from the dashboard,
  // else fall back to the active journal's base currency from localStorage.
  const sym = useMemo(() => {
    if (currencySymbol) return currencySymbol;
    try {
      return getCurrencySymbol((localStorage.getItem("jx-base-currency") || "USD").toLowerCase());
    } catch {
      return "$";
    }
  }, [currencySymbol]);
  // ISO code of the journal currency (e.g. INR), used to label the cash
  // position-size unit so it matches the journal, not a hardcoded "USD".
  const curCode = useMemo(() => {
    try {
      return (localStorage.getItem("jx-base-currency") || "USD").toUpperCase();
    } catch {
      return "USD";
    }
  }, []);
  const [mode, setMode] = useState("quick");
  // ---- customizable section order (free, drag to reorder) ----
  const [sectionOrder, setSectionOrder] = useState(DEFAULT_SECTION_ORDER);
  const orderSaveTimer = useRef(null);
  const [useChart, setUseChart] = useState(false); // "Log on chart" toggle
  const [chartMeta, setChartMeta] = useState(null); // {symbol,timeframe,entryPrice,exitPrice,entryTime,exitTime}
  const [voice, setVoice] = useState(null); // { blob, transcript, durationSec }
  const [jsonText, setJsonText] = useState(""); // pasted JSON
  const [jsonErr, setJsonErr] = useState(""); // parse error message
  const [form, setForm] = useState(EMPTY);
  const [toast, setToast] = useState(null);
  const [invalid, setInvalid] = useState(null); // required field flagged on save
  const [planAnswered, setPlanAnswered] = useState(false); // Yes/No picked for "Followed your plan?"
  // personal rules checklist (Settings → Trading rules). null = not ticked yet
  const tradingRules = useTradingRules() || [];
  const [ruleChecks, setRuleChecks] = useState(null);
  const [saving, setSaving] = useState(false);
  const reloadingRef = useRef(false); // stay busy through the post-save reload
  const [symbols, setSymbols] = useState([]);
  const [customStrategies, setCustomStrategies] = useState([]);
  const [customEmotions, setCustomEmotions] = useState([]);
  const [maxImages, setMaxImages] = useState(MAX_IMAGES); // plan-gated per-trade cap
  /* ---- which journal this trade logs into (switchable in-modal) ---- */
  const [activeAccountId, setActiveAccountId] = useState(currentAccountId);
  const [view, setView] = useState("form"); // form | arrange | journal | paste
  const [asking, setAsking] = useState(false); // "discard this trade?"
  const [round, setRound] = useState(0); // new voice recorder after "add another"
  const [history, setHistory] = useState([]); // saved trades, for "your BTC so far"
  const [showUpgrade, setShowUpgrade] = useState(false);
  const [upgradeReason, setUpgradeReason] = useState("");
  const [kept, setKept] = useState(false); // an unfinished trade was brought back
  const [left, setLeft] = useState(Infinity); // free trades left this month
  // keep the in-modal selection in sync with the dashboard's active journal
  // whenever the modal (re)opens or the dashboard switches underneath it.
  useEffect(() => {
    if (open) setActiveAccountId(currentAccountId);
  }, [open, currentAccountId]);

  /* ---- load the saved section order when the modal opens (from the local
     IndexedDB cache, so there's no extra API call). Falls back to defaults. */
  useEffect(() => {
    if (!open) return;
    let active = true;
    (async () => {
      try {
        const u = await getFromIndexedDB("user-data");
        const raw = u?.logSectionOrder;
        if (!raw || !active) return;
        const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
        if (!parsed || typeof parsed !== "object") return;
        setSectionOrder({
          quick: mergeSectionOrder(parsed.quick, DEFAULT_SECTION_ORDER.quick),
          detailed: mergeSectionOrder(parsed.detailed, DEFAULT_SECTION_ORDER.detailed),
        });
      } catch {
        /* corrupt/absent → keep defaults */
      }
    })();
    return () => {
      active = false;
    };
  }, [open]);

  /* persist a new order: write to IndexedDB immediately (so the next open is
     instant) and best-effort sync to the profile string, debounced. */
  const persistSectionOrder = (next) => {
    const str = JSON.stringify(next);
    (async () => {
      try {
        const u = (await getFromIndexedDB("user-data")) || {};
        await saveToIndexedDB("user-data", { ...u, logSectionOrder: str });
      } catch {
        /* ignore cache write failures */
      }
    })();
    clearTimeout(orderSaveTimer.current);
    orderSaveTimer.current = setTimeout(() => {
      axios
        .put(
          `${API_BASE}/api/auth/update-profile`,
          { logSectionOrder: str },
          { withCredentials: true },
        )
        .catch(() => {
          /* best-effort — the local cache is the source of truth for render */
        });
    }, 700);
  };

  // latest order, persisted once the drag settles (avoids spamming the
  // rate-limited /update-profile endpoint on every crossing → 429s)
  const pendingOrderRef = useRef(null);
  const handleReorder = (nextIds) => {
    // a short haptic tick each time a section crosses another (mobile)
    if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(12);
    setSectionOrder((prev) => {
      const next = { ...prev, [mode]: nextIds };
      pendingOrderRef.current = next;
      return next;
    });
  };
  const flushOrder = () => {
    if (pendingOrderRef.current) {
      persistSectionOrder(pendingOrderRef.current);
      pendingOrderRef.current = null;
    }
  };

  const activeAccount = useMemo(
    () =>
      accounts.find((a) => a._id === activeAccountId) ||
      accounts.find((a) => a._id === currentAccountId) ||
      accounts[0] ||
      null,
    [accounts, activeAccountId, currentAccountId],
  );
  const acctSym = (acc) =>
    acc ? (accountSymbols[acc.name] ?? acc.currency ?? sym) : sym;
  const acctBalance = (acc) => (acc ? (currentBalances[acc.name] ?? 0) : 0);
  const chooseAccount = (acc) => {
    if (!acc) return;
    setActiveAccountId(acc._id);
    Cookies.set("accountId", acc._id, { expires: 365 });
    try {
      localStorage.setItem("jx-account-id", acc._id);
    } catch {}
    setView("form");
  };

  const baselineRef = useRef(null); // form snapshot at open → "unsaved changes"
  const set = (k, v) => {
    setForm((f) => ({ ...f, [k]: v }));
    if (k === invalid) setInvalid(null); // typing in the flagged field clears it
  };

  // Warn (native "Leave site?") on tab-close/refresh when there are unsaved edits
  const isDirty =
    open && baselineRef.current != null && (serializeForm(form) !== baselineRef.current || !!voice?.blob);
  // a new trade is kept as a draft, so only edits and attached files need the warning
  const newDraft = isDirty && !initialTrade?._id;
  useBeforeUnload(isDirty && !saving && (!newDraft || !!voice?.blob || form.screenshots.length > 0));
  useEffect(() => {
    if (newDraft && !saving) writeDraft({ form: { ...form, screenshots: [] }, mode, accountId: activeAccountId || currentAccountId, at: Date.now() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form, mode, newDraft, saving]);
  const startAgain = () => { writeDraft(null); setKept(false); setForm(EMPTY); setVoice(null); };

  const flash = (type, msg, ms = 3000) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), ms);
  };
  // Missing required field: explain it, outline it red, and move focus there
  // so the trader never has to hunt for what's wrong.
  const needField = (field, msg) => {
    setInvalid(field);
    flash("danger", msg);
    requestAnimationFrame(() => {
      const el = document.querySelector(`[role="dialog"] [data-field="${field}"]`);
      el?.scrollIntoView({ block: "center", behavior: "smooth" });
      el?.focus({ preventScroll: true });
    });
  };

  /* -------- Import from JSON (paste) -------------------------------------
     No AI on our side: the user pastes a JSON object (from a screenshot they
     ran through ChatGPT, or typed) and we map it onto the detailed-log form. */
  const prefillFromJson = () => {
    const raw = (jsonText || "").trim();
    if (!raw) { setJsonErr("Paste the answer first."); return; }
    let d;
    try {
      // tolerate ``` / ```json code fences and surrounding prose
      let s = raw.replace(/```(?:json)?/gi, "").trim();
      const a = s.indexOf("{"), b = s.lastIndexOf("}");
      if (a !== -1 && b !== -1 && b > a) s = s.slice(a, b + 1);
      d = JSON.parse(s);
    } catch {
      setJsonErr("That text is cut short. Copy the whole answer, from { to }.");
      return;
    }
    if (!d || typeof d !== "object" || Array.isArray(d)) {
      setJsonErr("There is no trade in that text. Copy the whole answer, from { to }.");
      return;
    }
    const has = (v) => v !== undefined && v !== null && v !== "";
    let filled = 0;
    // counted here, not inside setForm: React may run an updater later
    const patch = {};
    if (has(d.symbol)) { patch.symbol = String(d.symbol).toUpperCase(); filled++; }
    if (d.direction === "long" || d.direction === "short") { patch.direction = d.direction; filled++; }
    if (has(d.size) && !isNaN(Number(d.size))) { patch.size = String(d.size); patch.sizeUnit = "asset"; filled++; }
    if (has(d.entry) && !isNaN(Number(d.entry))) { patch.entry = String(d.entry); filled++; }
    if (has(d.exit) && !isNaN(Number(d.exit))) { patch.exit = String(d.exit); filled++; }
    if (has(d.fees) && !isNaN(Number(d.fees))) { patch.feeValue = String(Math.abs(Number(d.fees))); patch.feeUnit = "currency"; filled++; }
    if (has(d.pnl) && !isNaN(Number(d.pnl))) { patch.netPnl = String(d.pnl); filled++; }
    if (has(d.openTime)) { patch.entryTime = String(d.openTime).slice(0, 16); patch.useDuration = false; filled++; }
    if (has(d.closeTime)) { patch.exitTime = String(d.closeTime).slice(0, 16); patch.useDuration = false; filled++; }
    if (has(d.notes)) { patch.notes = String(d.notes); filled++; }
    if (!filled) { setJsonErr("There is no trade in that text. Copy the whole answer, from { to }."); return; }
    setForm((f) => ({ ...f, ...patch }));
    setJsonErr("");
    setJsonText("");
    // land on the tab that can use what was found
    const n = (v) => has(v) && !isNaN(Number(v));
    setMode(n(d.entry) && n(d.size) ? "detailed" : n(d.pnl) ? "quick" : "detailed");
    setView("form");
    flash("success", `Filled ${filled} field${filled > 1 ? "s" : ""}. Check them, then save.`);
  };

  /* chart annotation → mirror entry/exit into the form so prices + P&L and
     the saved tvChart stay in sync */
  const onChartChange = (meta) => {
    setChartMeta(meta);
    setForm((f) => ({
      ...f,
      // searching a symbol on the chart keeps the asset field in sync
      symbol: meta.symbol ? meta.symbol.toUpperCase() : f.symbol,
      entry: meta.entryPrice !== "" && meta.entryPrice != null ? String(meta.entryPrice) : f.entry,
      exit: meta.exitPrice !== "" && meta.exitPrice != null ? String(meta.exitPrice) : f.exit,
      size: meta.size !== "" && meta.size != null ? String(meta.size) : f.size,
      sizeUnit: meta.sizeUnit || f.sizeUnit,
      // auto-fill the quick-log P&L from the chart marks so it isn't re-typed
      netPnl: meta.pnl != null ? String(Math.round(meta.pnl * 100) / 100) : f.netPnl,
    }));
  };

  /* "Log on chart" only works when we can load a real, clickable candle feed
, that's crypto pairs on Binance. Stocks/futures/forex only have a
     read-only TradingView embed you can't mark on, so the toggle is disabled
     for them. */
  const chartMarkable = hasLiveCandles(form.symbol);
  const chartToggleDisabled = !!form.symbol && !chartMarkable;

  /* if the user switches to a symbol with no live chart, quietly turn the
     toggle off so they don't sit on an unusable read-only embed */
  useEffect(() => {
    if (chartToggleDisabled && useChart) setUseChart(false);
  }, [chartToggleDisabled, useChart]);

  /* load symbols from IndexedDB trades + custom chip lists */
  useEffect(() => {
    if (!open) return;
    setInvalid(null);
    // an unanswered question stays unanswered when a trade is edited
    setPlanAnswered(["yes", "no"].includes(ruleStatusOf(initialTrade)));
    setView("form");
    setAsking(false);
    setLossSide(false);
    setTiming(null);
    setRuleChecks(
      initialTrade?._id && Array.isArray(initialTrade.ruleChecks) && initialTrade.ruleChecks.length
        ? initialTrade.ruleChecks.map((c) => ({ ruleId: c.ruleId, text: c.text, checked: !!c.checked }))
        : null,
    );
    if (initialTrade?._id) {
      const base = tradeToForm(initialTrade);
      setForm(base);
      baselineRef.current = serializeForm(base);
      setMode(initialTrade.tradeStatus === "quick" ? "quick" : "detailed");
      // reopen the chart only for a trade that was marked on one
      setUseChart(!!initialTrade.tvChart);
    } else {
      const draft = readDraft(accounts);
      setForm(draft ? { ...EMPTY, ...draft.form } : EMPTY);
      setKept(!!draft);
      baselineRef.current = serializeForm(EMPTY);
      setMode(draft?.mode || "quick");
      setUseChart(false);
    }
    setChartMeta(null);
    setVoice(null);
    setToast(null);
    (async () => {
      try {
        const userData = await getFromIndexedDB("user-data");
        const trades = userData?.trades || [];
        setHistory(trades);
        setLeft(tradesRemaining(userData));
        const seen = new Map();
        [...trades]
          .sort(
            (a, b) =>
              new Date(b.openTime || b.closeTime) -
              new Date(a.openTime || a.closeTime),
          )
          .forEach((t) => {
            const s = (t.symbol || "").toUpperCase();
            if (s && !seen.has(s)) seen.set(s, true);
          });
        // order: most-recently-used (localStorage) → symbols seen in real
        // trades (recency) → stored/defaults, so the last pair you logged leads
        const stored = readStoredSymbols() || DEFAULT_SYMBOLS;
        const recent = readRecentSymbols();
        const merged = [
          ...new Set(
            [...recent, ...seen.keys(), ...stored].map((s) => s.toUpperCase()),
          ),
        ];
        writeStoredSymbols(merged);
        setSymbols(merged);
        setCustomStrategies(
          (await getFromIndexedDB("jx-custom-strategies")) || [],
        );
        setCustomEmotions((await getFromIndexedDB("jx-custom-emotions")) || []);
        const perTrade = getPlanRules(userData).limits.imagesPerTrade;
        setMaxImages(
          perTrade === Infinity ? MAX_IMAGES : perTrade || MAX_IMAGES,
        );
      } catch (e) {
        console.error("IndexedDB read failed:", e);
      }
    })();
  }, [open]);

  const addCustomStrategy = async (v) => {
    const next = [...new Set([...customStrategies, v])];
    setCustomStrategies(next);
    set("strategy", v);
    try {
      await saveToIndexedDB("jx-custom-strategies", next);
    } catch {}
  };
  const addCustomEmotion = async (v) => {
    const next = [...new Set([...customEmotions, v])];
    setCustomEmotions(next);
    set("emotion", v);
    try {
      await saveToIndexedDB("jx-custom-emotions", next);
    } catch {}
  };

  /* ---------- calculations (mirrors backend semantics) ---------- */
  const num = (v) => (v === "" || v == null ? null : Number(v));
  const calc = useMemo(() => {
    const entry = num(form.entry);
    const exit = num(form.exit);
    const size = num(form.size);
    const lev = num(form.leverage) || 1;
    const dir = form.direction === "long" ? 1 : -1;

    /* asset quantity regardless of input unit */
    const assetQty =
      form.sizeUnit === "asset"
        ? size
        : size && entry
          ? (size * lev) / entry
          : null;
    const notional = assetQty && entry ? assetQty * entry : null; // position value
    const quantityUSD =
      form.sizeUnit === "usd" ? size : notional ? notional / lev : null; // margin

    const feeVal = num(form.feeValue) || 0;
    const feeAmount =
      form.feeUnit === "percent"
        ? notional
          ? (notional * feeVal) / 100
          : 0
        : feeVal;

    const grossPnl =
      entry && exit && assetQty ? (exit - entry) * assetQty * dir : null;
    const pnl = grossPnl != null ? grossPnl - feeAmount : null;
    const retPct = pnl != null && notional ? (pnl / notional) * 100 : null;

    const sl = num(form.stopLoss);
    const tp = num(form.takeProfit);
    const plannedRR =
      entry && sl && tp && Math.abs(entry - sl) > 0
        ? Math.abs(tp - entry) / Math.abs(entry - sl)
        : null;
    const expectedLoss =
      entry && sl && assetQty ? Math.abs(entry - sl) * assetQty : 0;
    const expectedProfit =
      entry && tp && assetQty ? Math.abs(tp - entry) * assetQty : 0;
    const realizedR =
      pnl != null && expectedLoss > 0 ? pnl / expectedLoss : null;

    return {
      assetQty,
      notional,
      quantityUSD,
      feeAmount,
      pnl,
      retPct,
      plannedRR,
      expectedLoss,
      expectedProfit,
      realizedR,
    };
  }, [form]);

  const timeframeValue =
    form.timeframe === "custom"
      ? form.tfCustom
        ? `${form.tfCustom}m`
        : ""
      : form.timeframe || "";

  const [timing, setTiming] = useState(null); // null = work it out from the form

  /* quick mode auto outcome */
  const quickPnl = form.logMethod === "pnl" ? num(form.netPnl) : calc.pnl;
  /* net-P&L sign toggle (profit / loss) shown inside the input.
     Flips the sign of the entered amount — type/tap a number, tap to mark a loss. */
  const pnlNeg = (() => {
    const n = num(form.netPnl);
    return n != null && n < 0;
  })();
  // Profit / Loss is chosen explicitly; the amount box takes a plain number.
  // Until an amount exists the choice is remembered and applied as they type.
  const [lossSide, setLossSide] = useState(false);
  const pnlSide = form.netPnl === "" ? (lossSide ? "loss" : "win") : pnlNeg ? "loss" : "win";
  const setPnlSide = (side) => {
    setLossSide(side === "loss");
    const n = Number(String(form.netPnl ?? "").trim());
    if (String(form.netPnl).trim() === "" || !Number.isFinite(n) || n === 0) return;
    const abs = Math.abs(n);
    set("netPnl", String(side === "loss" ? -abs : abs));
  };
  const setPnlAmount = (v) => {
    let raw = String(v ?? "").trim().replace(/^\+/, "");
    let loss = pnlSide === "loss";
    if (raw.startsWith("-") || raw.startsWith("−")) { loss = true; raw = raw.slice(1); } // typed a minus
    setLossSide(loss);
    set("netPnl", raw === "" ? "" : loss ? `-${raw}` : raw);
  };

  /* ---------- images ---------- */
  const totalBytes = form.screenshots.reduce(
    (s, i) => s + (i.file?.size || (i.sizeKB ? i.sizeKB * 1024 : 0)),
    0,
  );
  const addImages = (files) => {
    const incoming = Array.from(files || []).filter((f) =>
      f.type.startsWith("image/"),
    );
    let bytes = totalBytes;
    const next = [...form.screenshots];
    for (const f of incoming) {
      if (next.length >= maxImages) {
        flash(
          "danger",
          maxImages === 1
            ? "The Free plan keeps 1 screenshot per trade"
            : `Up to ${maxImages} screenshots per trade`,
        );
        break;
      }
      if (bytes + f.size > MAX_BYTES) {
        flash("danger", "Screenshots exceed the 10MB limit");
        break;
      }
      bytes += f.size;
      next.push({ name: f.name, url: URL.createObjectURL(f), file: f });
    }
    set("screenshots", next);
  };

  /* ---------- submit ---------- */
  const save = async (addAnother) => {
    /* validation */
    if (!form.symbol.trim()) return needField("symbol", "Add a symbol, or tap a recent one");
    if (mode === "quick" && form.logMethod === "pnl") {
      if (form.netPnl === "") return needField("netPnl", "Add your net P&L to log this trade");
    } else if (!(num(form.entry) && num(form.size))) {
      return needField(num(form.entry) ? "size" : "entry", "Entry price and position size are required");
    }
    if (!form.useDuration && form.exitTime) {
      const wrong = form.entryTime && new Date(form.exitTime) < new Date(form.entryTime) ? "It closes before it opens. Check the times."
        : new Date(form.exitTime) > new Date(Date.now() + 6e4) ? "That close time is still to come. Check the date." : "";
      if (wrong) { showRow("timing", true); return flash("danger", wrong); }
    }
    // Prefer the journal the dashboard is currently showing, then the cookie,
    // then the durable localStorage copy.
    const accountId =
      activeAccountId ||
      currentAccountId ||
      Cookies.get("accountId") ||
      (typeof window !== "undefined" && localStorage.getItem("jx-account-id"));
    if (!accountId) {
      // genuinely no journal, send them to pick/create one
      flash("danger", "Select a journal to log into first");
      onClose?.();
      onNoJournal?.();
      return;
    }
    // keep cookie + localStorage in sync for the API call and future logs
    Cookies.set("accountId", accountId, { expires: 365 });
    try {
      localStorage.setItem("jx-account-id", accountId);
    } catch {}

    /* plan limit: trades per month — only on NEW trades, edits are always allowed */
    if (!isEdit) {
      try {
        const userData = await getFromIndexedDB("user-data");
        const allowed = await canAddTrade(userData);
        if (!allowed) {
          const limit = getPlanRules(userData).limits.tradeLimitPerMonth;
          setUpgradeReason(`You've logged all ${limit} trades on your Free plan this month.`);
          setShowUpgrade(true);
          return;
        }
      } catch {}
    }

    const isQuickPnl = mode === "quick"; // quick log is always net-P&L based
    const pnl = isQuickPnl ? Number(form.netPnl) : (calc.pnl ?? 0);
    const hasExit = !!num(form.exit);

    let openTime, closeTime, durationHrs;
    if (form.useDuration) {
      // Simple mode: a duration on a chosen date (defaults to today). We anchor
      // the close at noon on that date and back-date the open by the duration,
      // so the trade lands on the right day and the duration is preserved.
      const dateStr = form.tradeDate || nowLocal().slice(0, 10); // today where the trader is
      const close = new Date(`${dateStr}T12:00:00`);
      durationHrs =
        form.durationUnit === "hour"
          ? Math.max(0, num(form.durationVal) || 0)
          : Math.max(0, (num(form.durationVal) || 0) / 60);
      const open = new Date(close.getTime() - durationHrs * 36e5);
      openTime = open.toISOString();
      closeTime = close.toISOString();
    } else {
      openTime = form.entryTime
        ? new Date(form.entryTime).toISOString()
        : new Date(form.exitTime || Date.now()).toISOString(); // only a close time: never open after it
      closeTime = form.exitTime
        ? new Date(form.exitTime).toISOString()
        : isQuickPnl || hasExit
          ? new Date().toISOString()
          : "";
      durationHrs =
        openTime && closeTime
          ? Math.max(0, (new Date(closeTime) - new Date(openTime)) / 36e5)
          : 0;
    }

    // If the user MARKED entry & exit on the chart (real click times), use
    // those candle times as the trade's open/close, unless they explicitly
    // chose "just duration" mode.
    if (useChart && !form.useDuration && chartMeta?.entryTime && chartMeta?.exitTime) {
      openTime = chartMeta.entryTime;
      closeTime = chartMeta.exitTime;
      durationHrs = Math.max(0, (new Date(closeTime) - new Date(openTime)) / 36e5);
    }

    const fd = new FormData();
    fd.append("accountId", accountId);
    fd.append("symbol", form.symbol.trim().toUpperCase());
    fd.append("direction", form.direction);
    fd.append(
      "tradeStatus",
      mode === "quick" ? "quick" : hasExit || closeTime ? "closed" : "running",
    );
    fd.append("quantityUSD", calc.quantityUSD ?? 0);
    fd.append("leverage", num(form.leverage) || 1);
    fd.append("totalQuantity", calc.assetQty ?? 0);
    fd.append("sizeUnit", form.sizeUnit);
    fd.append(
      "entries",
      JSON.stringify(
        num(form.entry)
          ? [
              {
                price: num(form.entry),
                allocation: 100,
                quantity: calc.assetQty || 0,
              },
            ]
          : [],
      ),
    );
    fd.append(
      "exits",
      JSON.stringify(
        hasExit
          ? [
              {
                mode: "price",
                price: num(form.exit),
                allocation: 100,
                quantity: calc.assetQty || 0,
              },
            ]
          : [],
      ),
    );
    fd.append(
      "sls",
      JSON.stringify(
        num(form.stopLoss)
          ? [{ mode: "price", price: num(form.stopLoss), allocation: 100 }]
          : [],
      ),
    );
    fd.append(
      "tps",
      JSON.stringify(
        num(form.takeProfit)
          ? [{ mode: "price", price: num(form.takeProfit), allocation: 100 }]
          : [],
      ),
    );
    fd.append("avgEntryPrice", num(form.entry) || 0);
    fd.append("avgExitPrice", num(form.exit) || 0);
    fd.append("avgSLPrice", num(form.stopLoss) || 0);
    fd.append("avgTPPrice", num(form.takeProfit) || 0);
    fd.append("expectedProfit", calc.expectedProfit || 0);
    fd.append("expectedLoss", calc.expectedLoss || 0);
    fd.append("rr", calc.plannedRR ? `1:${fmt(calc.plannedRR, 1)}` : "");
    fd.append("feeType", form.feeUnit);
    fd.append("openFeeValue", num(form.feeValue) || 0);
    fd.append("feeAmount", calc.feeAmount || 0);
    fd.append("pnl", pnl || 0);
    fd.append("pnlAfterFee", pnl || 0);
    fd.append("openTime", openTime);
    if (closeTime) fd.append("closeTime", closeTime);
    fd.append("duration", durationHrs);
    fd.append("reason", JSON.stringify(form.strategy ? [form.strategy] : []));
    const voiceT = (voice?.transcript || "").trim();
    fd.append(
      "learnings",
      voiceT ? `${form.notes ? form.notes + "\n\n" : ""}🎙 Voice note: ${voiceT}` : form.notes,
    );
    if (rulesAnswered) fd.append("ruleChecks", JSON.stringify(rulesPayload()));
    else if (!useRules && planAnswered) fd.append("rulesFollowed", form.followedPlan);
    else fd.append("rulesStatus", isEdit ? ruleStatusOf(initialTrade) : ""); // untouched: keep what it was
    fd.append("strategy", form.strategy || "");
    fd.append("marketCondition", form.market || "");
    fd.append("timeframe", timeframeValue);
    fd.append("confidence", form.confidence);
    fd.append("emotion", form.emotion || "");
    fd.append("mistakes", JSON.stringify(form.mistakes));
    // new files to upload
    form.screenshots.forEach(
      (img) => img.file && fd.append("images", img.file),
    );
    // on edit, tell the server which already-saved screenshots to keep (the ones
    // without a fresh `file`); anything omitted was removed by the user.
    if (isEdit) {
      fd.append(
        "keepImages",
        JSON.stringify(
          form.screenshots.filter((img) => !img.file && img.url).map((img) => img.url),
        ),
      );
    }
    if (voice?.blob) {
      fd.append("voiceNote", voice.blob, "voice-note.webm");
      fd.append("voiceNoteTranscript", voiceT);
      fd.append("voiceNoteDuration", String(voice.durationSec || 0));
    }

    /* chart annotation → tvChart metadata so the details page can redraw the
       marked chart with entry/exit + timeframes. Gated by the plan's monthly
       chart-log allowance (existing chart trades being edited are exempt). */
    let attachChart = useChart && !!chartMeta?.entryPrice && !!chartMeta?.exitPrice;
    if (attachChart && !isEdit) {
      try {
        const ud = await getFromIndexedDB("user-data");
        if (!canChartLog(ud)) {
          attachChart = false;
          const lim = getPlanRules(ud).limits.chartLogLimitPerMonth;
          flash(
            "danger",
            `Chart not attached, you've used all ${lim} chart logs this month. Upgrade to Pro for unlimited.`,
            4000,
          );
        }
      } catch {}
    }
    if (attachChart) {
      const tvTfMap = { "1m": "1", "5m": "5", "15m": "15", "1h": "60", "4h": "240", "1d": "D" };
      fd.append(
        "tvChart",
        JSON.stringify({
          symbol: (chartMeta.symbol || form.symbol).toUpperCase(),
          exchange: "BINANCE",
          timeframe: tvTfMap[chartMeta.timeframe] || "60",
          entryTime: chartMeta.entryTime || openTime,
          exitTime: chartMeta.exitTime || closeTime || openTime,
          entryPrice: Number(chartMeta.entryPrice),
          exitPrice: Number(chartMeta.exitPrice),
          stopPrice: num(form.stopLoss) || 0,
          takeProfit: num(form.takeProfit) || 0,
        }),
      );
    }

    setSaving(true);
    try {
      const res = isEdit
        ? await axios.put(
            `${API_BASE}/api/trades/update/${initialTrade._id}`,
            fd,
            { withCredentials: true },
          )
        : await axios.post(`${API_BASE}/api/trades/addd`, fd, {
            withCredentials: true,
          });
      const trade = res.data?.trade;

      // remember this pair as most-recently-used so it leads the chips next time
      pushRecentSymbol(trade?.symbol || form.symbol);

      // mirror new trades to the tracking sheet (fire-and-forget, client-only)
      if (!isEdit && trade) {
        logTradeToSheet(tradeToSheetPayload(trade, "manual"));
      }

      /* sync IndexedDB cache so the journal updates offline too. */
      try {
        const userData = (await getFromIndexedDB("user-data")) || {};
        userData.trades = isEdit
          ? (userData.trades || []).map((t) =>
              t._id === trade._id ? { ...t, ...trade } : t,
            )
          : [...(userData.trades || []), trade];
        await saveToIndexedDB("user-data", userData);
      } catch (e) {
        console.error("IndexedDB sync failed:", e);
      }

      // background Drive backup (debounced, silent, no loader)
      scheduleAutoBackup();

      onSaved?.(trade, { updated: isEdit, another: addAnother && !isEdit });
      onSubmit?.(trade);

      if (!isEdit) { writeDraft(null); setKept(false); setLeft((n) => Math.max(0, n - 1)); }
      if (addAnother && !isEdit) {
        // stay in the modal for the next entry
        flash("success", `${trade?.symbol || form.symbol} saved. Ready for the next one.`);
        setHistory((h) => (trade ? [...h, trade] : h));
        setForm(EMPTY);
        // none of the last trade's answers carry over
        setVoice(null);
        setChartMeta(null);
        setUseChart(false);
        setRuleChecks(null);
        setPlanAnswered(false);
        setLossSide(false);
        setTiming(null);
        setRound((n) => n + 1);
        requestAnimationFrame(() => document.querySelector('[role="dialog"] [data-field="symbol"]')?.focus());
      } else if (live) {
        if (!isEdit) setForm(EMPTY);
        onClose?.();
      } else {
        // IndexedDB is now updated → refresh so every view
        // reflects the new trade.
        reloadingRef.current = true;
        try {
          sessionStorage.setItem("jx-post-save", "1");
        } catch {}
        setTimeout(() => window.location.reload(), 650);
      }
    } catch (err) {
      console.error("Save trade failed:", err);
      // backend safety-cap hit → show the upgrade sheet, not a red toast
      if (err.response?.status === 403 && err.response?.data?.code === "LIMIT") {
        setUpgradeReason(err.response.data.message || "You've hit your Free plan trade limit.");
        setShowUpgrade(true);
      } else {
        flash("danger", err.response?.data?.message || "Could not save trade, try again");
      }
    } finally {
      // stay busy while the page reloads
      if (!reloadingRef.current) setSaving(false);
    }
  };

  const isQuick = mode === "quick";


  /* ---------- closing: ask first when something was typed ---------- */
  const leave = () => {
    if (saving) return;
    if (view !== "form") return setView("form");
    if (isDirty && !asking) return setAsking(true);
    setAsking(false);
    if (!isEdit) startAgain();
    onClose?.();
  };

  /* Cmd/Ctrl+Enter saves; an image can be pasted anywhere in the window */
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && !saving && view === "form" && !showUpgrade) {
        e.preventDefault();
        save(false);
      }
    };
    const onPaste = (e) => {
      const files = [...(e.clipboardData?.files || [])].filter((f) => f.type.startsWith("image/"));
      if (files.length && view === "form") { e.preventDefault(); takeImages(files); }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("paste", onPaste);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("paste", onPaste); };
  });

  /* ---------- rows that stay open the way the trader left them ---------- */
  const [rows, setRows] = useState({});
  useEffect(() => {
    try { setRows(JSON.parse(localStorage.getItem(OPEN_KEY) || "{}") || {}); } catch {}
  }, []);
  const isOpen = (id) => rows[id] ?? id === "risk";
  const showRow = (id, on) => setRows((r) => {
    const next = { ...r, [id]: on };
    try { localStorage.setItem(OPEN_KEY, JSON.stringify(next)); } catch {}
    return next;
  });
  const row = (id, value, children) => (
    <Row id={id} tone={{ timing: "plan", mind: "violet", psychology: "violet", screenshots: "peach", notes: "plan" }[id]} title={SECTION_NAMES[id]} value={value} open={isOpen(id)} onToggle={() => showRow(id, !isOpen(id))}>{children}</Row>
  );
  const takeImages = (files) => { addImages(files); showRow("screenshots", true); };

  const money = useMoney(sym);
  /* ---------- your own record, shown as you pick ---------- */
  const mine = useMemo(
    () => history.filter((t) => t.closeTime && t._id !== initialTrade?._id && (!t.accountId || !activeAccount?._id || t.accountId === activeAccount._id)),
    [history, initialTrade, activeAccount],
  );
  const record = (list) => {
    if (!list.length) return null;
    const net = list.reduce((s, t) => s + (Number(t.pnl) || 0), 0);
    const won = list.filter((t) => Number(t.pnl) > 0).length;
    return <>{list.length} trade{list.length === 1 ? "" : "s"}, {Math.round((won / list.length) * 100)}% won, <b className={net > 0 ? "up" : net < 0 ? "down" : undefined}>{money.full(net, true)}</b></>;
  };
  const key = plainSymbol(form.symbol);
  const same = useMemo(() => (key ? mine.filter((t) => plainSymbol(t.symbol) === key) : []), [mine, key]);
  const last = same.length ? same.reduce((a, b) => (new Date(b.closeTime) > new Date(a.closeTime) ? b : a)) : null;
  const again = useMemo(() => {
    if (!last || isEdit) return null;
    const f = tradeToForm(last);
    const keys = ["strategy", "timeframe", "tfCustom", "market", ...(mode === "detailed" ? ["size", "sizeUnit", "leverage", "feeValue", "feeUnit"] : [])];
    const found = Object.fromEntries(keys.filter((k) => f[k]).map((k) => [k, f[k]]));
    if (!Object.keys(found).some((k) => !["sizeUnit", "feeUnit", "tfCustom"].includes(k))) return null;
    return Object.keys(found).some((k) => String(form[k] ?? "") !== String(found[k])) ? found : null;
  }, [last, form, mode, isEdit]);

  const suggestions = useMemo(() => {
    const exact = symbols.some((s) => plainSymbol(s) === key);
    const hits = key && !exact ? symbols.filter((s) => plainSymbol(s).includes(key)) : [];
    return (hits.length ? hits : symbols).slice(0, 10);
  }, [symbols, key]);

  /* ---------- rules ---------- */
  // An older trade logged as "followed" opens with every rule ticked.
  const legacyFollowed = isEdit && !initialTrade?.ruleChecks?.length && ruleStatusOf(initialTrade) === "yes";
  const useRules = tradingRules.length > 0 || (Array.isArray(ruleChecks) && ruleChecks.length > 0);
  // untouched rules are "not tracked", never "broken"
  const rulesAnswered = useRules && (legacyFollowed || (Array.isArray(ruleChecks) && ruleChecks.length > 0));
  const rulesPayload = () =>
    Array.isArray(ruleChecks) && ruleChecks.length
      ? ruleChecks
      : tradingRules.map((x) => ({ ruleId: x.id, text: x.text, checked: legacyFollowed }));
  const planBlock = useRules ? (
    <RulesChecklist rules={tradingRules} value={ruleChecks} onChange={setRuleChecks} defaultChecked={legacyFollowed} />
  ) : (
    <div className={l.plan}>
      <span>Did you follow your plan?</span>
      <Choice
        small label="Did you follow your plan?" value={planAnswered ? form.followedPlan : null}
        options={[[true, "Yes", "win"], [false, "No", "loss"]]}
        onChange={(v) => { const off = planAnswered && form.followedPlan === v; setPlanAnswered(!off); set("followedPlan", off ? false : v); }}
      />
    </div>
  );

  /* ---------- the form ---------- */
  const kind = timing || (form.useDuration ? "length" : form.entryTime || form.exitTime ? "times" : "now");
  const setKind = (k) => {
    setTiming(k);
    setForm((f) => ({ ...f, useDuration: k === "length", ...(k === "now" ? { entryTime: "", exitTime: "" } : null) }));
  };
  const day = (v) => new Date(v).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const span = form.entryTime && form.exitTime ? durationText(new Date(form.exitTime) - new Date(form.entryTime)) : "";
  const whenText = kind === "length"
    ? [form.tradeDate ? new Date(`${form.tradeDate}T12:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "Today", form.durationVal && `held ${form.durationVal} ${form.durationUnit === "hour" ? "h" : "min"}`].filter(Boolean).join(", ")
    : kind === "times" && (form.exitTime || form.entryTime) ? [day(form.exitTime || form.entryTime), span && `held ${span}`].filter(Boolean).join(", ") : "Just now";

  const box = (k, label, extra = {}) => (
    <Field key={k} label={label} type="number" data-field={k} aria-invalid={invalid === k || undefined} value={form[k]} onChange={(e) => set(k, e.target.value)} {...extra} />
  );
  const pick = (k) => (v) => set(k, form[k] === v ? null : v);
  const baseName = form.symbol ? form.symbol.split("/")[0].slice(0, 8) : "Units";
  // a stop past the entry can be a trailing one, so only ask when the target agrees
  const past = (v, sign) => num(v) && num(form.entry) && (num(v) - num(form.entry)) * sign * (form.direction === "long" ? 1 : -1) > 0;
  const wrongSide = past(form.stopLoss, 1) && (!num(form.takeProfit) || past(form.takeProfit, -1));
  const setupRecord = form.strategy && record(mine.filter((t) => (t.strategy || t.reason?.[0]) === form.strategy));

  const notesRow = (id) => row(id, [form.notes.trim() && `${form.notes.trim().slice(0, 34)}${form.notes.trim().length > 34 ? "…" : ""}`, (voice?.blob || initialTrade?.voiceNote?.url) && "voice note"].filter(Boolean).join(", "), (
    <>
      <textarea
        className={l.area} aria-label="Notes" rows={4} value={form.notes} onChange={(e) => set("notes", e.target.value)}
        placeholder="Why you took it, what you saw, what you would do again or avoid."
      />
      <VoiceNoteRecorder key={round} dashed onChange={setVoice} existingUrl={initialTrade?.voiceNote?.url || ""} />
    </>
  ));

  const N = {
    asset: (
      <div className={l.core}>
        <div className={l.asset}>
          <Field
            label="Symbol" data-field="symbol" aria-invalid={invalid === "symbol" || undefined} placeholder="BTC/USDT" autoCapitalize="characters" spellCheck={false}
            value={form.symbol} onChange={(e) => set("symbol", e.target.value.toUpperCase())}
          />
          <Choice show label="Side" value={form.direction} onChange={(v) => set("direction", v)} options={[["long", "Long", "plan"], ["short", "Short", "plan"]]} />
        </div>
        {suggestions.length > 0 && (
          <div className={l.scroll} role="group" aria-label="Symbols you use">
            {suggestions.map((s) => <button key={s} type="button" className={l.chip} data-tone={symbolTone(s)} aria-pressed={form.symbol === s} onClick={() => set("symbol", s)}>{s}</button>)}
          </div>
        )}
        {same.length > 0 && (
          <p className={l.record}>
            <span>Your {isEdit && "other "}{form.symbol}{isEdit ? " trades" : " so far"}: {record(same)}</span>
            {again && <button type="button" className="st-link" onClick={() => setForm((f) => ({ ...f, ...again }))}>Use the same setup as last time</button>}
          </p>
        )}
      </div>
    ),
    timing: row("timing", whenText, <Timing kind={kind} onKind={setKind} form={form} set={set} history={mine} />),
    edge: row("edge", [form.strategy, form.market, timeframeValue].filter(Boolean).join(", "), (
      <>
        <Chips tone="gold" label="Strategy" options={[...new Set([...DEFAULT_STRATEGIES, ...customStrategies, ...(form.strategy ? [form.strategy] : [])])]} value={form.strategy} onChange={pick("strategy")} add={addCustomStrategy} placeholder="Opening range" />
        {setupRecord && <p className={l.note}>Your {form.strategy} trades so far: {setupRecord}</p>}
        <Chips tone="plan" label="Market" options={["Trending", "Ranging", "Volatile"]} value={form.market} onChange={pick("market")} />
        <Chips tone="violet" label="Timeframe" options={TIMEFRAMES} value={form.timeframe} onChange={pick("timeframe")}>
          <button type="button" className={l.chip} data-tone="violet" aria-pressed={form.timeframe === "custom"} onClick={() => pick("timeframe")("custom")}>Other</button>
          {form.timeframe === "custom" && <input className={l.chipInput} type="number" inputMode="numeric" aria-label="Timeframe in minutes" placeholder="Minutes" value={form.tfCustom} onChange={(e) => set("tfCustom", e.target.value)} />}
        </Chips>
      </>
    )),
    psychology: row("psychology", [form.emotion, form.confidence > 0 && `confidence ${form.confidence} of 5`, form.mistakes.filter((m) => m !== "None").join(", ")].filter(Boolean).join(", "), (
      <>
        <Chips tone="violet" label="Feeling when you entered" options={[...new Set([...DEFAULT_EMOTIONS, ...customEmotions, ...(form.emotion ? [form.emotion] : [])])]} value={form.emotion} onChange={pick("emotion")} add={addCustomEmotion} placeholder="Anxious" />
        <Scale label="Confidence" value={form.confidence} onChange={(v) => set("confidence", v)} />
        <Chips
          tone="loss" label="Mistakes" options={MISTAKES} value={form.mistakes}
          onChange={(m) => {
            const on = form.mistakes.includes(m);
            if (m === "None") return set("mistakes", on ? [] : ["None"]);
            const others = form.mistakes.filter((x) => x !== "None");
            set("mistakes", on ? others.filter((x) => x !== m) : [...others, m]);
          }}
        />
      </>
    )),
    screenshots: row("screenshots", form.screenshots.length ? `${form.screenshots.length} added` : "", (
      <Shots list={form.screenshots} max={maxImages} bytes={totalBytes} onAdd={addImages} onRemove={(i) => set("screenshots", form.screenshots.filter((_, x) => x !== i))} />
    )),
  };

  if (isQuick) {
    N.result = (
      <div className={l.core}>
        <div className={l.result}>
          <Field
            big label="Net P&L" type="number" pre={`${pnlSide === "loss" ? "−" : "+"}${sym}`} placeholder="250" data-field="netPnl" aria-invalid={invalid === "netPnl" || undefined}
            value={String(form.netPnl).replace(/^-/, "")} onChange={(e) => setPnlAmount(e.target.value)}
          />
          <Choice show label="Result" value={pnlSide} onChange={setPnlSide} options={[["win", "Profit", "win"], ["loss", "Loss", "loss"]]} />
        </div>
        <QuickFillChips value={String(form.netPnl).replace(/^-/, "")} onPick={setPnlAmount} defaults={["100", "250", "500", "1000"]} storageKey="jx-pnl-chips" prefix={sym} allowNegative tone={pnlSide} />
        {planBlock}
      </div>
    );
    N.note = notesRow("note");
  } else {
    N.chart = (
      <Row id="chart" title={SECTION_NAMES.chart} value={chartToggleDisabled ? "Crypto pairs only" : useChart ? "On" : ""} open={useChart} disabled={chartToggleDisabled} onToggle={() => setUseChart((v) => !v)}>
        {form.symbol
          ? <ChartAnnotator key={round} symbol={form.symbol} direction={form.direction} initialEntry={form.entry} initialExit={form.exit} initialSize={form.size} initialSizeUnit={form.sizeUnit} sym={sym} quoteCode={curCode} onChange={onChartChange} />
          : <p className={l.note}>Add a crypto symbol above to load its chart. Click it to place your entry and exit, and the prices fill in.</p>}
      </Row>
    );
    const onChart = useChart && !!form.symbol; // the chart has its own entry, exit and size boxes
    N.entryexit = (
      <div className={l.core}>
        {!onChart && (
          <>
            <div className={l.three}>
              {box("entry", "Entry price", { placeholder: "61240" })}
              {box("exit", "Exit price", { placeholder: "Still open" })}
              {box("size", "Size", {
                placeholder: form.sizeUnit === "usd" ? "5000" : "0.5", wide: true,
                post: <Unit label="Size in" value={form.sizeUnit} onChange={(u) => set("sizeUnit", u)} options={[["asset", baseName], ["usd", curCode]]} />,
              })}
            </div>
            <QuickFillChips
              value={form.size} onPick={(v) => set("size", v)} prefix={form.sizeUnit === "usd" ? sym : ""}
              defaults={form.sizeUnit === "usd" ? ["100", "500", "1000", "5000"] : ["0.25", "0.5", "1", "2", "5"]}
              storageKey={form.sizeUnit === "usd" ? `jx-size-cash-chips-${curCode}` : "jx-size-asset-chips"}
            />
          </>
        )}
        <div className={l.two}>
          {box("leverage", "Leverage", { placeholder: "1", post: <span aria-hidden="true">×</span> })}
          {box("feeValue", "Fees", {
            placeholder: form.feeUnit === "percent" ? "0.1" : "12.40",
            post: <Unit label="Fees in" value={form.feeUnit} onChange={(u) => set("feeUnit", u)} options={[["percent", "%"], ["currency", sym]]} />,
          })}
        </div>
        {calc.notional != null && <p className={l.note}>Position worth <b>{sym}{fmt(calc.notional)}</b>{calc.feeAmount > 0 && <>, fees <b>{sym}{fmt(calc.feeAmount)}</b></>}.</p>}
        {planBlock}
      </div>
    );
    N.risk = row("risk", [form.stopLoss && `stop ${form.stopLoss}`, form.takeProfit && `target ${form.takeProfit}`, calc.plannedRR != null && `1 : ${fmt(calc.plannedRR, 1)}`].filter(Boolean).join(", "), (
      <>
        <div className={l.two}>
          {box("stopLoss", "Stop loss", { placeholder: "60100" })}
          {box("takeProfit", "Take profit", { placeholder: "66540" })}
        </div>
        {wrongSide && (
          <p className={l.strip} data-tone="peach">
            <span>On a {form.direction} the stop usually sits {form.direction === "long" ? "below" : "above"} the entry.</span>
            <button type="button" className="st-link" onClick={() => set("direction", form.direction === "long" ? "short" : "long")}>Make it a {form.direction === "long" ? "short" : "long"}</button>
          </p>
        )}
        {calc.plannedRR != null && calc.expectedLoss > 0
          ? <p className={l.note}>Risking <b>{sym}{fmt(calc.expectedLoss, 0)}</b> to make <b>{sym}{fmt(calc.expectedProfit, 0)}</b>.</p>
          : <p className={l.note}>With a stop, JournalX can show this trade as a multiple of what you risked.</p>}
      </>
    ));
    N.notes = notesRow("notes");
  }
  const order = mergeSectionOrder(sectionOrder[mode], DEFAULT_SECTION_ORDER[mode]);

  /* ---------- footer: the result so far, then save ---------- */
  const pnlNow = isQuick ? quickPnl : calc.pnl;
  const summary = pnlNow != null && Number.isFinite(pnlNow)
    ? <><b className={pnlNow > 0 ? "up" : pnlNow < 0 ? "down" : undefined}>{money.full(pnlNow, true)}</b>{!isQuick && [calc.retPct != null && ` ${fmt(calc.retPct, 1).replace("-", "−")}%`, calc.realizedR != null && ` ${fmt(calc.realizedR, 1).replace("-", "−")}R`].filter(Boolean).join(",")}</>
    : isQuick ? "Symbol and P&L are all you need" : "Symbol, entry and size are all you need";

  const foot = asking ? (
    <>
      <p className={l.sum}><b>{isEdit ? "Leave without saving your changes?" : "Discard this trade?"}</b></p>
      <button type="button" className="st-btn st-btn--sm" onClick={leave}>Discard</button>
      <button type="button" className="st-btn st-btn--sm st-btn--gold" onClick={() => setAsking(false)}>Keep editing</button>
    </>
  ) : view === "form" ? (
    <>
      <p className={`${l.sum} st-num`} aria-live="polite">{summary}</p>
      {!isEdit && <button type="button" className="st-btn st-btn--sm" onClick={() => save(true)} disabled={saving}>Save, add another</button>}
      <button type="button" className="st-btn st-btn--sm st-btn--gold" onClick={() => save(false)} disabled={saving} aria-keyshortcuts="Meta+Enter Control+Enter">{saving ? "Saving…" : isEdit ? "Save changes" : "Save trade"}</button>
    </>
  ) : view === "arrange" ? (
    <>
      <span className={l.sum} />
      <button type="button" className="st-btn st-btn--sm" onClick={() => { const next = { ...sectionOrder, [mode]: [...DEFAULT_SECTION_ORDER[mode]] }; setSectionOrder(next); persistSectionOrder(next); }}>Reset order</button>
      <button type="button" className="st-btn st-btn--sm st-btn--gold" onClick={() => setView("form")}>Done</button>
    </>
  ) : view === "paste" ? (
    <>
      <span className={l.sum} />
      <button type="button" className="st-btn st-btn--sm st-btn--gold" onClick={prefillFromJson}>Fill the form</button>
    </>
  ) : null;

  const TITLES = {
    form: isEdit ? "Edit trade" : "Log a trade",
    arrange: "Arrange the form",
    journal: "Switch journal",
    paste: "Fill from text",
  };
  const SUBS = {
    arrange: `Put "${isQuick ? "Only P&L" : "Entry & exit"}" in the order you work. It saves by itself.`,
    journal: "This trade is saved in the journal you pick.",
  };

  return (
    <>
      <Window
        open={open} onClose={leave} busy={saving} title={TITLES[view]} sub={SUBS[view]} onBack={view === "form" ? undefined : () => setView("form")}
        focus={isEdit ? undefined : '[data-field="symbol"]'} foot={foot}
        head={view === "form" && activeAccount && !isEdit && (
          <button type="button" className={l.journal} onClick={() => setView("journal")} disabled={saving} aria-label={`Saving to ${activeAccount.name}. Switch journal`}>
            <span>{activeAccount.name}</span><ChevronDown size={18} aria-hidden="true" />
          </button>
        )}
      >
        <Toast toast={toast} />
        <div
          className={l.form} hidden={view !== "form"} inert={saving || undefined}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); if (e.dataTransfer.files?.length) takeImages(e.dataTransfer.files); }}
        >
          <div className={l.top}>
            <Choice label="How to log it" value={mode} onChange={setMode} options={[["quick", "Only P&L", "gold"], ["detailed", "Entry & exit", "gold"]]} />
            <button type="button" className={l.tool} onClick={() => { setJsonErr(""); setView("paste"); }}><ClipboardPaste size={18} aria-hidden="true" /> <span>Fill from text</span></button>
            <button type="button" className={l.tool} onClick={() => setView("arrange")}><ArrowDownUp size={18} aria-hidden="true" /> <span>Arrange</span></button>
          </div>
          {!isEdit && kept && <p className={l.strip} data-tone="plan"><span>We kept the trade you had not saved.</span><button type="button" className="st-link" onClick={startAgain}>Start again</button></p>}
          {!isEdit && left <= 5 && (
            <p className={l.strip} data-tone={left ? "gold" : "loss"}>
              <span>{left ? `${left} free trade${left === 1 ? "" : "s"} left this month.` : "You have used this month's free trades. What you type here is kept."}</span>
              <button type="button" className="st-link" onClick={() => { setUpgradeReason("Pro has no monthly limit. The trade you are typing is kept."); setShowUpgrade(true); }}>See Pro</button>
            </p>
          )}
          {order.filter((id) => N[id]).map((id) => <Fragment key={id}>{N[id]}</Fragment>)}
        </div>

        {view === "arrange" && <Arrange ids={order} names={SECTION_NAMES} onChange={handleReorder} onDone={flushOrder} />}

        {view === "journal" && (
          <JournalList
            accounts={accounts} activeId={activeAccount?._id} onPick={chooseAccount}
            balance={(a) => `${acctSym(a)}${acctBalance(a).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
            onNew={() => { setView("form"); if (onNoJournal) { onClose?.(); onNoJournal(); } else window.location.href = "/create-account"; }}
          />
        )}

        {view === "paste" && (
          <div className={l.paste}>
            <ol>
              <li><a className="st-link" href={CHATGPT_JSON_URL} target="_blank" rel="noopener noreferrer">Open ChatGPT with the instructions ready</a></li>
              <li>Give it a screenshot of the trade, or type it: <q>BTCUSDT long, 0.5 size, entry 61000, exit 62250</q></li>
              <li>Copy its answer and paste it here</li>
            </ol>
            <textarea
              className={l.area} data-code rows={9} spellCheck={false} aria-label="Trade as text" aria-invalid={!!jsonErr || undefined} value={jsonText} placeholder={TRADE_JSON_SAMPLE}
              onChange={(e) => { setJsonText(e.target.value); if (jsonErr) setJsonErr(""); }}
            />
            {jsonErr && <p className={l.warn} role="alert">{jsonErr}</p>}
            <button type="button" className={l.tool} onClick={() => navigator.clipboard?.writeText(TRADE_JSON_SAMPLE).then(() => flash("success", "Example copied"), () => {})}><Copy size={18} aria-hidden="true" /> <span>Copy the example</span></button>
            <p className={l.note}>JournalX does not send anything to ChatGPT. You paste the answer yourself and check it before saving.</p>
          </div>
        )}
      </Window>
      <UpgradeSheet open={showUpgrade} onClose={() => setShowUpgrade(false)} title="You have used this month's free trades" reason={upgradeReason} />
    </>
  );
}
