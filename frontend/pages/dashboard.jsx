"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/router";
import dynamic from "next/dynamic";
import Head from "next/head";
import axios from "axios";
import Cookies from "js-cookie";
import { ArrowUpDown, BookOpen, Calculator, ChevronLeft, Globe, History, LayoutGrid, Share2 } from "lucide-react";

import FullPageLoader, { Candles } from "@/components/ui/FullPageLoader";
import { siteFonts } from "@/components/site/fonts";
import { takeNext } from "@/components/site/auth/next";
import AppSidebar from "@/components/app/AppSidebar";
import Overview from "@/components/app/Overview";
import BottomBar from "@/components/revampV2/BottomBar";
import ToastCard from "@/components/ui/ToastCard";
import { buildSampleTrades } from "@/components/app/sampleTrades";

import { fetchAccountsAndTrades } from "@/utils/fetchAccountAndTrades";
import { getFromIndexedDB, saveToIndexedDB } from "@/utils/indexedDB";
import { getCurrencySymbol } from "@/utils/currencySymbol";
import { convertTrade, getConversionFactor } from "@/utils/fx";
import { planIsOn, planState } from "@/components/app/planState";
import usePlanWatch from "@/components/app/planWatch";
import PlanNotice, { PendingNotice, UpgradeBadge } from "@/components/app/PlanNotice";
import { celebrate, takeJustUpgraded } from "@/components/app/celebrate";
import { getPlanRules } from "@/utils/planRestrictions";
import { connectDrive, warmDriveConnection, isDriveConnected, isDriveConfigured } from "@/utils/driveBackup";
import { EARLY_USER_INFO, fetchUserInfo } from "@/utils/userInfo";

const API_BASE = process.env.NEXT_PUBLIC_API_URL;

/* Only the Overview ships with the page. Everything else loads when it is
   opened, and the ones used most are fetched once the page is idle. */
const Wait = () => <div className="jx-panel__wait"><Candles /></div>;
const tab = (load) => dynamic(load, { ssr: false, loading: Wait });
const win = (load) => dynamic(load, { ssr: false });

const loadTrades = () => import("@/components/revampV2/TradesLogPanel");
const loadLog = () => import("@/components/revampV2/LogTradeModal");
const TradesLogPanel = tab(loadTrades);
const ActivitiesPanel = tab(() => import("@/components/revampV2/ActivitiesPanel"));
const MarketsPanel = tab(() => import("@/components/revampV2/MarketsPanel"));
const ToolsPanel = tab(() => import("@/components/revampV2/ToolsPanel"));
const SharePanel = tab(() => import("@/components/revampV2/SharePanel"));
const ImportExportPanel = tab(() => import("@/components/revampV2/ImportExportPanel"));
const SettingsPanel = tab(() => import("@/components/revampV2/SettingsPanel"));
const LogTradeModal = win(loadLog);
const SettingsModal = win(() => import("@/components/revampV2/SettingsModal"));
const JournalsModal = win(() => import("@/components/revampV2/JournalsModal"));
const SupportModal = win(() => import("@/components/revampV2/SupportModal"));
const ShortcutsHelp = win(() => import("@/components/revampV2/ShortcutsHelp"));
const UpgradeModal = win(() => import("@/components/app/UpgradeModal"));
const UpgradedToast = win(() => import("@/components/app/UpgradeModal").then((m) => m.UpgradedToast));
const MobileInstallBanner = win(() => import("@/components/pwa/InstallPwa").then((m) => m.MobileInstallBanner));
const FirstRunFlow = win(() => import("@/components/authFlow/FirstRunFlow"));

/* a window is added the first time it opens, then stays so it can close itself */
function useOpened(open) {
  const seen = useRef(false);
  if (open) seen.current = true;
  return seen.current;
}

/* Sample journal shown until real data is connected / when journal is empty
   (same seeded data the Overview uses, so every tab tells one story) */
const DUMMY_TRADES = buildSampleTrades();
const NO_TRADES = []; // the upgrade window must not call sample trades "yours"

const NAV_ITEMS = [
  { id: "overview", label: "Overview", icon: LayoutGrid },
  { id: "trades", label: "Trades log", icon: History },
  { id: "blogs", label: "Learn", icon: BookOpen },
  { id: "markets", label: "Markets", icon: Globe },
  { id: "tools", label: "Calculators", icon: Calculator },
  { id: "share", label: "Share", icon: Share2 },
  { id: "importexport", label: "Import and export", icon: ArrowUpDown },
];

const SETTINGS_SUBPAGES = {
  tools: "Calculators",
  blogs: "Learn",
  share: "Share",
  importexport: "Import and export",
};

const signedCash = (v, sym) => `${v < 0 ? "\u2212" : v > 0 ? "+" : ""}${sym}${Math.abs(Number(v)).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function Dashboard() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState("overview");
  const [loading, setLoading] = useState(true);
  // set when the success screen sends the user here after paying
  const [justUpgraded, setJustUpgraded] = useState(null);
  /* keep the active section (and Support) in the URL so deep-links, refreshes
     and the browser/phone Back button work — mirrors the ?settings=<id>
     behaviour inside Settings. */
  const navTab = (id) => {
    setActiveTab(id);
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (id && id !== "overview") url.searchParams.set("view", id);
    else url.searchParams.delete("view");
    if (id !== "settings") url.searchParams.delete("settings"); // drop sub-section
    url.searchParams.delete("support");
    window.history.pushState({ jxView: id }, "", url.toString());
  };
  // pages reached from the mobile Settings hub, with their header title
  const fromSettings = useRef(false);
  const backToSettings = () => {
    // return the way we came so the phone's Back stack stays clean
    if (fromSettings.current && typeof window !== "undefined" && window.history.length > 1) {
      fromSettings.current = false;
      window.history.back();
    } else {
      navTab("settings");
    }
  };
  const openSupport = () => {
    setShowSupport(true);
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    url.searchParams.set("support", "1");
    window.history.pushState({ jxSupport: 1 }, "", url.toString());
  };
  const closeSupport = () => {
    if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("support")) {
      window.history.back();
    } else {
      setShowSupport(false);
    }
  };
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const apply = () => {
      const p = new URLSearchParams(window.location.search);
      setActiveTab(p.get("view") || "overview");
      setShowSupport(!!p.get("support"));
    };
    apply();
    window.addEventListener("popstate", apply);
    return () => window.removeEventListener("popstate", apply);
  }, []);
  const [showSwitchModal, setShowSwitchModal] = useState(false);
  const [journalEditId, setJournalEditId] = useState(null); // deep-link to a journal's edit form
  const [journalsView, setJournalsView] = useState("list"); // 'list' | 'create'
  const [showSupport, setShowSupport] = useState(false);
  // first-run onboarding: "journal" → "trade" → "insights" (null = not shown)
  const [firstRun, setFirstRunState] = useState(null);
  const setFirstRun = (s) => {
    setFirstRunState(s);
    try {
      if (s) localStorage.setItem("jx-firstrun", s);
      else { localStorage.removeItem("jx-firstrun"); localStorage.setItem("jx-onboarded", "1"); }
    } catch {}
  };
  const [loggedIn, setLoggedIn] = useState(true); // assume true to avoid flicker; set on mount

  useEffect(() => {
    setLoggedIn(Cookies.get("isVerified") === "yes");
  }, []);

  // mobile? → Settings renders as an in-page tab (bottom bar visible) instead
  // of a covering modal
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const mq = window.matchMedia("(max-width: 760px)");
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener?.("change", sync);
    return () => mq.removeEventListener?.("change", sync);
  }, []);
  const [showLogTrade, setShowLogTrade] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [importSignal, setImportSignal] = useState(0);

  /* ---------- global keyboard shortcuts ----------
     ? → help · L → log trade · G then O/T/M → navigate.
     Ignored while typing in a field; letter keys pause while any dialog is open. */
  useEffect(() => {
    const isTyping = (el) =>
      !!el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));
    let gAt = 0;
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isTyping(e.target)) return;
      if (e.key === "?") { e.preventDefault(); setShowShortcuts((v) => !v); return; }
      if (typeof document !== "undefined" && document.querySelector('.jx-modal-overlay, [aria-modal="true"]')) return;
      const k = e.key.toLowerCase();
      const now = Date.now();
      if (k === "g") { gAt = now; return; }
      if (gAt && now - gAt < 900) {
        gAt = 0;
        if (k === "o") { navTab("overview"); return; }
        if (k === "t") { navTab("trades"); return; }
        if (k === "m") { navTab("markets"); return; }
      }
      if (k === "l") { e.preventDefault(); setShowLogTrade(true); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // the app frame: page fonts and flat surfaces (styles/app-shell.css)
  useEffect(() => {
    const names = ["jx-app", ...siteFonts.split(" ")];
    document.documentElement.classList.add(...names);
    return () => document.documentElement.classList.remove(...names);
  }, []);
  useEffect(() => {
    if (loading) return undefined;
    // once the page has settled, or as soon as it is touched: never before first paint
    let done = false;
    const go = () => { if (!done) { done = true; loadLog(); loadTrades(); } };
    const id = setTimeout(go, 5000);
    const on = ["pointerdown", "pointermove", "keydown"];
    on.forEach((e) => window.addEventListener(e, go, { once: true, passive: true }));
    return () => { clearTimeout(id); on.forEach((e) => window.removeEventListener(e, go)); };
  }, [loading]);

  const [userData, setUserData] = useState(null);
  const [accounts, setAccounts] = useState([]);
  const [accountTrades, setAccountTrades] = useState([]);
  const [accountSymbols, setAccountSymbols] = useState({});

  /* ---------- data loading (same flow as old dashboard-web) ---------- */
  const loadedOnceRef = useRef(false);
  useEffect(() => {
    // run the full load only once per mount, navigating between in-app tabs
    // (e.g. opening Settings) must never re-trigger the whole reload.
    if (loadedOnceRef.current) return;
    loadedOnceRef.current = true;
    const loadEverything = async () => {
      setLoading(true);
      try {
        const userRes = await fetchUserInfo();
        const { userData } = userRes.data;
        setUserData(userData);
        // a successful user-info means we're authenticated → enable normal
        // (non-guest) interaction so in-app modals/buttons aren't intercepted.
        if (userData) setLoggedIn(true);

        if (userData) {
          await saveToIndexedDB("user-data", userData);
          if (userData?.plans) await saveToIndexedDB("plans", userData.plans);
          if (userData?.name) localStorage.setItem("userName", userData.name);
          // silently warm the Drive token so background auto-backups work
          // without any popup for already-connected users.
          if (isDriveConfigured()) warmDriveConnection();
        }

        const result = await fetchAccountsAndTrades();
        if (result.redirectToLogin) {
          router.push("/login");
          return;
        }

        setAccounts(result.accounts || []);
        setAccountSymbols(result.accountSymbols || {});
        setAccountTrades(result.trades || []);

        // background: auto-sync connected exchanges (Binance/Bybit), then refresh
        // trades if anything new came in. Fire-and-forget — never blocks the UI.
        if (userData) {
          (async () => {
            try {
              const st = await axios.get(`${API_BASE}/api/integrations/exchange/status`, { withCredentials: true });
              if (!st.data?.pro) return;
              const ex = st.data.exchanges || {};
              let importedAny = 0;
              for (const id of Object.keys(ex)) {
                if (ex[id]?.connected && ex[id]?.autoSync !== false) {
                  try {
                    const r = await axios.post(`${API_BASE}/api/integrations/exchange/${id}/sync`, {}, { withCredentials: true });
                    importedAny += r.data?.imported || 0;
                  } catch { /* one exchange failing shouldn't stop others */ }
                }
              }
              if (importedAny > 0) {
                const fresh = await fetchAccountsAndTrades();
                setAccountTrades(fresh.trades || []);
              }
            } catch { /* not pro / offline — skip silently */ }
          })();
        }
      } catch (err) {
        const status = err?.response?.status;
        // 401 (no session) / 404 (stale userId cookie → user not in DB) just
        // means "not logged in" → run the dashboard in guest/demo mode.
        if (status === 401 || status === 404) {
          try { Cookies.remove("isVerified"); } catch {}
          setLoggedIn(false);
        } else {
          console.warn("Dashboard load failed, using cache:", err?.message);
        }
        try {
          const cachedUser = await getFromIndexedDB("user-data");
          if (cachedUser) {
            setUserData(cachedUser);
            const result = await fetchAccountsAndTrades();
            setAccounts(result.accounts || []);
            setAccountTrades(result.trades || []);
          }
        } catch (e) {
          console.warn("Cache fallback failed:", e?.message);
        }
      } finally {
        setLoading(false);
      }
    };

    loadEverything();
  }, [router]);

  /* ---------- ?log=1 (the old /add-trade address) opens the form once ---------- */
  useEffect(() => {
    if (!router.isReady || !router.query.log) return;
    setShowLogTrade(true);
    router.replace("/dashboard", undefined, { shallow: true });
  }, [router.isReady]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- verification param + onboarding trigger ---------- */
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("isVerified") === "yes") {
      Cookies.set("isVerified", "yes", {
        path: "/",
        sameSite: "Strict",
        expires: 365000,
      });
      // mark as logged in immediately so the guest click-guard doesn't
      // intercept onboarding (Next/Finish) right after signup.
      setLoggedIn(true);
      // brand-new Google signup → mark for onboarding
      if (params.get("newUser") === "1") {
        try { localStorage.setItem("jx-show-onboarding", "1"); } catch {}
      }
      // Google sign-in started from another page (checkout, integrations): go back
      // to it. The onboarding marker stays set for the next dashboard visit.
      const next = takeNext();
      if (next && !next.startsWith("/dashboard")) { router.replace(next); return; }
      // Fresh login/register: connect Google Drive now (alongside auth) so
      // backups never prompt later. If already connected, just refresh the
      // token silently. (If the browser blocks this popup, the first manual
      // Backup click, a user gesture, will connect instead.)
      if (isDriveConfigured()) {
        if (isDriveConnected()) warmDriveConnection();
        else connectDrive().catch(() => {});
      }
      window.history.replaceState({}, document.title, window.location.pathname);
    }
    // Onboarding shows ONLY right after a registration (manual OTP verify or
    // Google new-user), never on a normal login. The marker is consumed once.
    if (localStorage.getItem("jx-show-onboarding") === "1") {
      try { localStorage.removeItem("jx-show-onboarding"); } catch {}
      // new-user flow: set up journal → log first trade → first analytics
      setFirstRun("journal");
    } else {
      // resume an unfinished first-run (e.g. after a reload mid-setup)
      let saved = null;
      try { saved = localStorage.getItem("jx-firstrun"); } catch {}
      if (saved === "journal" || saved === "trade" || saved === "insights") setFirstRunState(saved);
    }
  }, []);

  /* ---------- derived data ---------- */
  const selectedAccountId =
    Cookies.get("accountId") ||
    (typeof window !== "undefined" && localStorage.getItem("jx-account-id"));
  const currentAccount =
    accounts.find((a) => a._id === selectedAccountId) || accounts[0];

  const selectedTrades = useMemo(() => {
    if (!currentAccount) return [];
    return accountTrades.filter((t) => t.accountId === currentAccount._id);
  }, [accountTrades, currentAccount]);

  // starting balance plus every trade, so it moves as soon as one is added
  const currentBalances = useMemo(() => Object.fromEntries(accounts.map((a) => [
    a.name,
    accountTrades.reduce((sum, x) => (x.accountId === a._id ? sum + (Number(x.pnl) || 0) : sum), a.startingBalance?.amount || 0),
  ])), [accounts, accountTrades]);

  /* ---------- after a trade is added: show it, offer to open it ---------- */
  const [saved, setSaved] = useState(null);
  const savedDay = useMemo(() => {
    const day = new Date().toDateString();
    const list = saved ? selectedTrades.filter((t) => new Date(t.closeTime || t.openTime).toDateString() === day) : [];
    return list.length > 1 ? { n: list.length, net: list.reduce((a, t) => a + (Number(t.pnl) || 0), 0) } : null;
  }, [saved, selectedTrades]);
  const [intent, setIntent] = useState(null); // tells Trades log to open or edit one trade
  const onLogged = (trade, meta) => {
    if (!trade) return;
    setAccountTrades((prev) => [...prev, trade]);
    if (!meta?.another) setSaved(trade); // still in the form: it says so itself
  };
  const goToTrade = (id, mode) => {
    setSaved(null);
    setIntent({ id, mode, at: Date.now() });
    navTab("trades");
  };

  const usingDummy = selectedTrades.length === 0;
  const rawTrades = usingDummy ? DUMMY_TRADES : selectedTrades;

  /* ---------- currency model ----------
     Trades are stored in the JOURNAL's own currency. The Journals modal and the
     Log/Edit modal always work in that native currency. The dashboard + trades
     log can DISPLAY in a chosen "display currency" (Settings → Base currency,
     stored as jx-display-currency). We never mutate trades for display, panels
     convert at format time using fxRate, so editing can never be corrupted. */
  const journalCurrency = (currentAccount?.currency || "USD").toUpperCase();
  // The sample journal is written in USD. Convert from USD while it's showing,
  // so it reads like a real account in any display currency (not ₹300 wins
  // shown as $3). Real trades always convert from the journal's own currency.
  const sourceCurrency = usingDummy ? "USD" : journalCurrency;
  const [displayCurrency, setDisplayCurrency] = useState(journalCurrency);
  const [fxRate, setFxRate] = useState(1);
  const fxTicket = useRef(0);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [upgradeReason, setUpgradeReason] = useState(null);
  // one upgrade window for the whole dashboard; limit prompts hand off here
  useEffect(() => {
    window.__jxUpgradeHost = true;
    const onOpen = (e) => { setUpgradeReason(e?.detail || null); setShowUpgradeModal(true); };
    window.addEventListener("jx-open-upgrade", onOpen);
    return () => { window.__jxUpgradeHost = false; window.removeEventListener("jx-open-upgrade", onOpen); };
  }, []);
  const openUpgrade = () => { setUpgradeReason(null); setShowUpgradeModal(true); };

  useEffect(() => {
    // mirror the active journal currency so the Log/Edit modal logs natively
    try { localStorage.setItem("jx-base-currency", journalCurrency); } catch {}

    // Each apply gets a ticket; only the latest one may commit. Without this a
    // slow rate fetch (e.g. INR) could land after a fast one (e.g. USDT) and
    // leave the INR rate under the USDT symbol. Symbol and rate change together.
    let alive = true;
    const apply = async (override) => {
      const ticket = ++fxTicket.current;
      const disp = (override || journalCurrency).toUpperCase();
      const rate = await getConversionFactor(sourceCurrency, disp);
      if (!alive || ticket !== fxTicket.current) return;
      setDisplayCurrency(disp);
      setFxRate(rate);
    };
    let saved = null;
    try { saved = localStorage.getItem("jx-display-currency"); } catch {}
    apply(saved);

    const onChange = (e) => {
      let s = e?.detail;
      if (s == null) { try { s = localStorage.getItem("jx-display-currency"); } catch {} }
      apply(s);
    };
    window.addEventListener("jx-currency-changed", onChange);
    return () => { alive = false; window.removeEventListener("jx-currency-changed", onChange); };
  }, [currentAccount?._id, journalCurrency, sourceCurrency]);

  // panels get NATIVE trades + the display fxRate; they convert only for display
  const trades = rawTrades;
  const currencySymbol = getCurrencySymbol(displayCurrency.toLowerCase()); // dashboard display
  const journalSymbol = getCurrencySymbol(journalCurrency.toLowerCase());  // for logging
  // read-only panels that print money with currencySymbol need converted values too
  const displayTrades = useMemo(
    () => (fxRate === 1 ? trades : trades.map((t) => convertTrade(t, fxRate))),
    [trades, fxRate],
  );

  const _sub = userData?.subscription || {};
  // banner: plan inactive, or ending within 2 days (free users once they have real trades)
  const monthUsed = (() => {
    const now = new Date();
    return selectedTrades.filter((t) => {
      const d = new Date(t.openTime || t.createdAt || t.closeTime);
      return !Number.isNaN(d.getTime()) && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    }).length;
  })();
  const plan = planState(userData?.subscription, monthUsed);
  const showPlanBanner = plan.show && !(plan.kind === "free" && usingDummy);
  // sidebar plan card: this month's trade usage against the plan's cap
  const planCard = (() => {
    if (plan.kind === "lifetime") return { kind: "active", plan: "lifetime" };
    if (plan.kind === "pro") {
      const d = _sub.expiresAt ? new Date(_sub.expiresAt) : null;
      return { kind: "active", plan: "pro", until: d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : null };
    }
    if (plan.kind === "trial") return { kind: "trial", daysLeft: plan.daysLeft, until: plan.until };
    if (plan.kind === "expiring" || plan.kind === "expired") return { kind: plan.kind, daysLeft: plan.daysLeft, trial: plan.trial };
    let limit = Infinity;
    try { limit = getPlanRules(userData).limits.tradeLimitPerMonth; } catch {}
    if (!Number.isFinite(limit)) return null;
    const now = new Date();
    const used = monthUsed;
    const resets = new Date(now.getFullYear(), now.getMonth() + 1, 1).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
    return { kind: "free", used, limit, resets };
  })();

  // celebrate once, after the dashboard has rendered
  useEffect(() => {
    if (loading) return;
    const v = takeJustUpgraded();
    if (!v) return;
    setJustUpgraded(v);
    const t = setTimeout(() => celebrate(), 350);
    return () => clearTimeout(t);
  }, [loading]);

  // a payment made earlier that the server had not confirmed yet
  const pending = usePlanWatch(loading ? null : userData?._id, (user, bought) => {
    setUserData(user);
    setJustUpgraded({ plan: bought });
    celebrate();
  });

  /* Setup ends with the free week. New accounts already have it; one that was
     never given a plan gets it here (the server refuses if a plan is on). */
  const startFreeWeek = async () => {
    const sub = userData?.subscription;
    if (!userData || planIsOn(sub) || sub?.startAt || sub?.expiresAt) return;
    try {
      const { data } = await axios.post(`${API_BASE}/api/auth/activate-trial`, {}, { withCredentials: true });
      if (!data?.subscription) return;
      const saved = (await getFromIndexedDB("user-data")) || {};
      await saveToIndexedDB("user-data", { ...saved, subscription: { ...saved.subscription, ...data.subscription } });
      setUserData((u) => ({ ...u, subscription: { ...u?.subscription, ...data.subscription } }));
    } catch { /* setup goes on without it */ }
  };
  const finishSetup = (next) => {
    setFirstRun(null);
    if (next === "import") { setActiveTab("trades"); setImportSignal((n) => n + 1); }
    else if (next === "rules") openSettingsSection("rules");
    else if (next === "upgrade") openUpgrade();
  };

  // open a Settings section directly (sidebar "Manage plan", "Set up rules")
  const openSettingsSection = (id) => {
    navTab("settings");
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("settings", id);
      window.history.replaceState(window.history.state, "", url.toString());
    } catch {}
  };
  const openBilling = () => openSettingsSection("billing");

  const settingsOpen = activeTab === "settings" && !isMobile;
  const mount = {
    log: useOpened(showLogTrade),
    journals: useOpened(showSwitchModal),
    support: useOpened(showSupport),
    upgrade: useOpened(showUpgradeModal),
    settings: useOpened(settingsOpen),
    keys: useOpened(showShortcuts),
  };

  if (loading) return (
    <>
      <Head><script dangerouslySetInnerHTML={{ __html: EARLY_USER_INFO }} /></Head>
      <FullPageLoader />
    </>
  );

  /* ---------- overview ---------- */
  const overview = (
    <Overview
      trades={trades}
      currencySymbol={currencySymbol}
      journalSymbol={journalSymbol}
      fxRate={fxRate}
      userName={userData?.name}
      accountId={currentAccount?._id}
      accountName={currentAccount?.name}
      usingDummy={usingDummy}
      startingBalance={currentAccount?.startingBalance?.amount || 0}
      onSwitchJournal={() => setShowSwitchModal(true)}
      onLogTrade={() => setShowLogTrade(true)}
      onTradeLogged={onLogged}
      onLimit={(text) => { setUpgradeReason({ title: "You have used this month's trades", sub: text }); setShowUpgradeModal(true); }}
      onNoJournal={() => { setJournalsView("create"); setShowSwitchModal(true); }}
      onOpenTrade={(x) => goToTrade(x._id, "open")}
      onOpenRules={() => openSettingsSection("rules")}
      onImport={() => {
        setActiveTab("trades");
        setImportSignal((n) => n + 1); // opens the import modal in Trades log
      }}
      onViewTrades={() => navTab("trades")}
      banner={pending ? <PendingNotice wait={pending} /> : showPlanBanner ? <PlanNotice state={plan} onUpgrade={openUpgrade} /> : null}
      badge={!pending && ((showPlanBanner && plan.kind === "free") || plan.kind === "trial") ? <UpgradeBadge card={planCard} onUpgrade={openUpgrade} /> : null}
    />
  );

  const TAB_CONTENT = {
    overview,
    trades: (
      <TradesLogPanel
        trades={trades}
        currencySymbol={currencySymbol}
        fxRate={fxRate}
        usingDummy={usingDummy}
        onAddTrade={() => setShowLogTrade(true)}
        onOpenTab={navTab}
        openImportSignal={importSignal}
        intent={intent}
        onTradesAdded={(newTrades) =>
          setAccountTrades((prev) => [...prev, ...(newTrades || [])])
        }
        onTradesDeleted={(ids) =>
          setAccountTrades((prev) => prev.filter((t) => !ids.includes(t._id)))
        }
        onTradeUpdated={(trade) =>
          setAccountTrades((prev) =>
            prev.map((t) => (t._id === trade._id ? { ...t, ...trade } : t)),
          )
        }
      />
    ),
    blogs: <ActivitiesPanel />,
    markets: <MarketsPanel trades={displayTrades} currencySymbol={currencySymbol} />,
    tools: <ToolsPanel currencySymbol={currencySymbol} trades={usingDummy ? NO_TRADES : displayTrades} balance={usingDummy || !currentAccount?.startingBalance?.amount ? 0 : (currentBalances[currentAccount.name] || 0) * fxRate} />,
    share: (
      <SharePanel
        trades={displayTrades}
        accountName={currentAccount?.name || "My journal"}
        currencySymbol={currencySymbol}
      />
    ),
    importexport: (
      <ImportExportPanel
        trades={trades}
        onImported={(newTrades) => setAccountTrades((prev) => [...prev, ...(newTrades || [])])}
      />
    ),
    // settings opens as a glassmorphic modal (see SettingsModal below)
  };

  return (
    <div
      className="jx-shell"
      onClickCapture={(e) => {
        // Guests can VIEW the demo dashboard, but any interaction routes them
        // to login. Logged-in users get the normal flow.
        if (loggedIn) return;
        const el = e.target.closest(
          "button, a, input, select, textarea, [role='button']",
        );
        if (!el) return;
        e.preventDefault();
        e.stopPropagation();
        router.push("/login?redirect=/dashboard");
      }}
    >
      <AppSidebar
        items={NAV_ITEMS}
        active={activeTab}
        onChange={navTab}
        accountName={currentAccount?.name}
        onAccountSwitch={() => setShowSwitchModal(true)}
        onLogTrade={() => setShowLogTrade(true)}
        user={userData}
        onProfile={() => navTab("settings")}
        onSupport={openSupport}
        planCard={planCard}
        onUpgrade={openUpgrade}
        onManagePlan={openBilling}
      />

      <main className="jx-shell__main">
        {/* Mobile-only install prompt (desktop uses the sidebar item) */}
        <div className="jx-pwa-banner-wrap">
          <MobileInstallBanner />
        </div>

        <div key={activeTab} className="jx-panel">
          {activeTab === "settings" && isMobile ? (
            <SettingsPanel
              user={userData}
              onNavigate={(id) => { fromSettings.current = true; navTab(id); }}
              onSupport={openSupport}
              onSwitchJournal={() => setShowSwitchModal(true)}
            />
          ) : isMobile && SETTINGS_SUBPAGES[activeTab] ? (
            /* on phones these pages are opened from Settings, so they get the
               same "‹ Title" header as Settings' own sub-screens */
            <div className="jx-subpage">
              <div className="jx-settings__mhead jx-subpage__head">
                <button type="button" className="jx-settings__mback" onClick={backToSettings} aria-label="Back to settings">
                  <ChevronLeft size={20} />
                </button>
                <h1 className="jx-settings__mtitle">{SETTINGS_SUBPAGES[activeTab]}</h1>
              </div>
              {TAB_CONTENT[activeTab]}
            </div>
          ) : (
            TAB_CONTENT[activeTab] || overview
          )}
        </div>
      </main>

      {/* Mobile bottom navigation (hidden on desktop) */}
      <BottomBar
        active={activeTab}
        onChange={navTab}
        onLogTrade={() => setShowLogTrade(true)}
        onSupport={openSupport}
        user={userData}
      />

      {/* Global keyboard-shortcuts cheat sheet (press ?) */}
      {mount.keys && <ShortcutsHelp open={showShortcuts} onClose={() => setShowShortcuts(false)} />}

      {/* Log trade modal (Quick log / Detailed), blurred backdrop */}
      {mount.log && <LogTradeModal
        live
        open={showLogTrade}
        onClose={() => setShowLogTrade(false)}
        currentAccountId={currentAccount?._id}
        currencySymbol={journalSymbol}
        accounts={accounts}
        currentBalances={currentBalances}
        accountSymbols={accountSymbols}
        onNoJournal={() => { setJournalsView("create"); setShowSwitchModal(true); }}
        onSaved={onLogged}
      />}

      {mount.journals && <JournalsModal
        open={showSwitchModal}
        onClose={() => { setShowSwitchModal(false); setJournalEditId(null); setJournalsView("list"); }}
        accounts={accounts}
        trades={accountTrades}
        currentBalances={currentBalances}
        currentAccountId={currentAccount?._id}
        editAccountId={journalEditId}
        initialView={journalsView}
      />}

      {justUpgraded && <UpgradedToast plan={justUpgraded.plan} onClose={() => setJustUpgraded(null)} />}
      {mount.upgrade && <UpgradeModal
        open={showUpgradeModal}
        onClose={() => setShowUpgradeModal(false)}
        trades={usingDummy ? NO_TRADES : displayTrades}
        currencySymbol={currencySymbol}
        displayCurrency={displayCurrency}
        state={plan}
        reason={upgradeReason}
      />}
      {mount.support && <SupportModal
        open={showSupport}
        onClose={closeSupport}
        user={userData}
        plan={userData?.subscription?.plan || "free"}
      />}


      {/* New-user onboarding: set up journal → log first trade → first analytics */}
      {firstRun && <FirstRunFlow
        open={!loading}
        step={firstRun}
        account={currentAccount}
        trades={accountTrades}
        plan={userData ? plan : undefined}
        onStepChange={setFirstRun}
        onTradeLogged={async (trade) => {
          if (!trade) return;
          await startFreeWeek();
          setAccountTrades((prev) => [...prev, trade]);
        }}
        onJournalSaved={async () => {
          const fresh = await fetchAccountsAndTrades();
          setAccounts(fresh.accounts || []);
          setAccountSymbols(fresh.accountSymbols || {});
          setAccountTrades(fresh.trades || []);
        }}
        onFinish={finishSetup}
      />}

      {/* Settings, glassmorphic modal */}
      {mount.settings && <SettingsModal
        open={settingsOpen}
        user={userData}
        onClose={() => navTab("overview")}
        onNavigate={(id) => navTab(id)}
        onSupport={() => { navTab("overview"); openSupport(); }}
        onSwitchJournal={() => setShowSwitchModal(true)}
      />}

      {saved && (
        <ToastCard
          key={saved._id} type="success" low life={8000} title={`${saved.symbol} saved`}
          chip={Number(saved.pnl) ? { text: signedCash(saved.pnl, journalSymbol), tone: saved.pnl > 0 ? "win" : "loss" } : undefined}
          action={{ label: "Add details", onClick: () => goToTrade(saved._id, "edit") }} onClose={() => setSaved(null)}
        >
          {savedDay && <>Today: {savedDay.n} trades, {signedCash(savedDay.net, journalSymbol)}</>}
        </ToastCard>
      )}
    </div>
  );
}
