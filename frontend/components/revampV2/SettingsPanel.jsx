"use client";

/* Settings. On larger screens this sits in the Settings window with a list of
   sections on the left; on phones it is a page that opens one section at a time. */

import { useEffect, useRef, useState } from "react";
import axios from "axios";
import Cookies from "js-cookie";
import { ArrowUpDown, Bell, BookOpen, Calculator, Camera, ChevronLeft, ChevronRight, CloudUpload, CreditCard, Gift, LifeBuoy, ListChecks, LogOut, Palette, Plug, Share2, SlidersHorizontal, User, Wallet } from "lucide-react";
import Window from "@/components/app/Window";
import { Choice, Field } from "@/components/app/LogParts";
import v from "@/components/app/TradeWindows.module.css";
import s from "@/components/app/Settings.module.css";
import ConfirmDialog from "./ConfirmDialog";
import Dropdown from "./Dropdown";
import Toast from "./Toast";
import { PLATFORMS } from "./ExchangeConnectModal";
import ExchangeSyncModal from "./ExchangeSyncModal";
import PlanLimitsCard from "./PlanLimitsCard";
import TradingRules, { useTradingRules } from "./TradingRules";
import { useTheme } from "@/utils/theme";
import { getFromIndexedDB, saveToIndexedDB } from "@/utils/indexedDB";
import { getCurrencySymbol } from "@/utils/currencySymbol";
import { backupToDrive, restoreFromDrive, isDriveConfigured } from "@/utils/driveBackup";

const SETTINGS_TABS = [
  { id: "profile", label: "Profile", sub: "Your name and photo, as they appear on what you share." },
  { id: "billing", label: "Plan and billing", sub: "What you are on and how much of it you use." },
  { id: "preferences", label: "Preferences", sub: "Where new trades go, the currency you see, and your goal." },
  { id: "rules", label: "Trading rules", sub: "Tick these on each trade to see what breaking them costs you." },
  { id: "integrations", label: "Exchanges", sub: "Bring trades in by themselves with a read-only key." },
  { id: "backup", label: "Backup", sub: "Keep a private copy in your own Google Drive." },
  { id: "notifications", label: "Notifications", sub: "Not ready yet." },
  { id: "refer", label: "Invite a friend", sub: "They start free, with no card." },
];

const API_BASE = process.env.NEXT_PUBLIC_API_URL;
const CURRENCIES = ["USD", "USDT", "EUR", "INR", "GBP"];
const EXCHANGES = [["binance", "Binance", "Crypto"], ["bybit", "Bybit", "Crypto"], ["tradovate", "Tradovate", "Futures"]];
const LIVE = EXCHANGES.map(([id]) => id);
const COMING = PLATFORMS.filter((p) => p.kind === "prop").map((p) => p.name);
const BY_FILE = PLATFORMS.filter((p) => p.kind !== "prop" && !LIVE.includes(p.id)).map((p) => p.name);

/* one line of the phone list */
function Item({ icon: Icon, tone, label, value, onClick, disabled }) {
  return (
    <li>
      <button type="button" className={s.item} onClick={onClick} disabled={disabled}>
        <i data-tone={tone} aria-hidden="true"><Icon size={19} /></i>
        <span>{label}</span>
        <em>{value}</em>
        <ChevronRight size={18} aria-hidden="true" />
      </button>
    </li>
  );
}

function Avatar({ url, name, size = 40 }) {
  return url
    /* eslint-disable-next-line @next/next/no-img-element */
    ? <img className={s.face} src={url} alt={name ? `Photo of ${name}` : "Your photo"} style={{ width: size, height: size }} />
    : <span className={s.face} style={{ width: size, height: size }}><User size={Math.round(size * 0.42)} aria-hidden="true" /></span>;
}

/* Sends people to /refer with this trader's id */
function Refer({ userId }) {
  const [copied, setCopied] = useState(false);
  const [link, setLink] = useState("");
  const message =
    "I keep my trading journal on JournalX. It's free to start, no card needed:";

  useEffect(() => {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "https://journalx.app";
    setLink(`${origin}/refer${userId ? `?ref=${encodeURIComponent(userId)}` : ""}`);
  }, [userId]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  };
  const nativeShare = async () => {
    try {
      await navigator.share({ title: "JournalX", text: message, url: link });
    } catch {}
  };
  const canNativeShare = typeof navigator !== "undefined" && !!navigator.share;
  const enc = encodeURIComponent;
  const shareLinks = [
    { label: "WhatsApp", href: `https://wa.me/?text=${enc(`${message} ${link}`)}` },
    { label: "Telegram", href: `https://t.me/share/url?url=${enc(link)}&text=${enc(message)}` },
    { label: "X", href: `https://twitter.com/intent/tweet?text=${enc(message)}&url=${enc(link)}` },
    { label: "Email", href: `mailto:?subject=${enc("Join me on JournalX")}&body=${enc(`${message}\n\n${link}`)}` },
  ];

  return (
    <div className={s.sec}>
      <div className={s.inline}>
        <Field label="Your link" value={link} readOnly onFocus={(e) => e.target.select()} />
        <button type="button" className="st-btn st-btn--sm st-btn--gold" onClick={copy}>{copied ? "Copied" : "Copy"}</button>
      </div>
      <div className={s.group}>
        <span>Send it</span>
        <div className={s.chips}>
          {shareLinks.map((x) => <a key={x.label} data-tone="plan" href={x.href} target="_blank" rel="noopener noreferrer">{x.label}</a>)}
          {canNativeShare && <button type="button" data-tone="plan" onClick={nativeShare}>More</button>}
        </div>
      </div>
    </div>
  );
}

/* Resize + compress an image File into a small JPEG data URL so the avatar
   works and persists entirely client-side (no backend dependency). */
function compressImage(file, max = 256, quality = 0.85) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("read failed"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("decode failed"));
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        try {
          resolve(canvas.toDataURL("image/jpeg", quality));
        } catch (e) {
          reject(e);
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function PhotoWindow({ open, currentUrl, name, onClose, onSaved }) {
  const fileRef = useRef(null);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const pick = (f) => {
    if (!f) return;
    if (!f.type.startsWith("image/")) return setError("Pick an image file.");
    if (f.size > 2 * 1024 * 1024) return setError("That photo is over 2 MB.");
    setError(null);
    setFile(f);
    setPreview(URL.createObjectURL(f));
  };

  const save = async () => {
    if (!file) return setError("Choose a photo first.");
    setSaving(true);
    try {
      // Always produce a compressed local data URL so the photo is saved
      // and shown even if the backend upload isn't available.
      let dataUrl = "";
      try {
        dataUrl = await compressImage(file, 256, 0.85);
      } catch {
        dataUrl = preview || "";
      }

      // Best-effort server upload (keeps cross-device sync when supported).
      let serverUrl = "";
      try {
        const fd = new FormData();
        fd.append("avatar", file);
        const res = await axios.put(`${API_BASE}/api/auth/update-profile`, fd, { withCredentials: true });
        serverUrl = res.data?.profile?.avatarUrl || "";
      } catch (e) {
        console.warn("Avatar server upload unavailable, using local image:", e?.message);
      }

      onSaved?.({ avatarUrl: serverUrl || dataUrl });
      setFile(null);
      setPreview(null);
      onClose?.();
    } catch (err) {
      console.error(err);
      setError("That did not save. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Window
      open={open} onClose={onClose} busy={saving} size="sm" title="Your photo"
      foot={(
        <>
          <span className={v.gap} />
          <button type="button" className="st-btn st-btn--sm" onClick={() => fileRef.current?.click()} disabled={saving}>{preview ? "Choose another" : "Choose a photo"}</button>
          {file && <button type="button" className="st-btn st-btn--sm st-btn--gold" onClick={save} disabled={saving}>{saving ? "Saving…" : "Save"}</button>}
        </>
      )}
    >
      <div className={s.none}>
        <Avatar url={preview || currentUrl} name={name} size={132} />
        <p>PNG or JPG, up to 2 MB.</p>
        {error && <p className={s.bad} role="alert">{error}</p>}
      </div>
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
    </Window>
  );
}

export default function SettingsPanel({ user, onNavigate, onSupport, onSwitchJournal, titleAs: Title = "h2" }) {
  const { theme, toggleTheme } = useTheme();

  /* responsive: mobile shows a list → full-screen section drill-in */
  const [isMobile, setIsMobile] = useState(false);
  const [mobileSection, setMobileSection] = useState(null); // null = list
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const mq = window.matchMedia("(max-width: 760px)");
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener?.("change", sync);
    return () => mq.removeEventListener?.("change", sync);
  }, []);

  // a new section starts at its top: the window scrolls when there is one, else the page
  const root = useRef(null);
  const [tab, setTab] = useState("profile");
  useEffect(() => {
    const box = root.current?.closest("[data-body]") || document.querySelector(".jx-shell__main");
    box?.scrollTo({ top: 0 });
    if (!root.current?.closest("[data-body]")) window.scrollTo({ top: 0 });
  }, [mobileSection, tab]);

  /* ---- URL param sync for mobile drill-in ----
     Opening a section pushes ?settings=<id> so the phone/browser Back button
     (and the on-screen back arrow) return to the param-free settings list. */
  const openMobileSection = (id) => {
    setMobileSection(id);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("settings", id);
      window.history.pushState({ jxSettings: id }, "", url.toString());
    }
  };
  const closeMobileSection = () => {
    // go back so the ?settings param is removed from history, not just hidden
    if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("settings")) {
      window.history.back();
    } else {
      setMobileSection(null);
    }
  };
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    // initialise from the URL (supports deep-links / refreshes on a section)
    const initial = new URLSearchParams(window.location.search).get("settings");
    if (initial) {
      setMobileSection(initial);
      // desktop opens the same section (e.g. "Manage plan", "Set up trading rules")
      if (SETTINGS_TABS.some((t) => t.id === initial)) setTab(initial);
    }
    const onPop = () => {
      const s = new URLSearchParams(window.location.search).get("settings");
      setMobileSection(s || null);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  /* subscription (for the mobile header status) */
  const [sub, setSub] = useState(null);
  const [toast, setToast] = useState(null);
  const tradingRules = useTradingRules();
  const flash = (type, msg, ms = 3000) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), ms);
  };

  /* profile */
  const [name, setName] = useState(user?.name || "");
  const [initialName, setInitialName] = useState(user?.name || "");
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl || "");
  const [baseCurrency, setBaseCurrency] = useState(user?.baseCurrency || "USD");
  const [savingProfile, setSavingProfile] = useState(false);
  const [showAvatar, setShowAvatar] = useState(false);
  const profileDirty = name.trim() !== (initialName || "").trim();

  /* journals (from IndexedDB) */
  const [accounts, setAccounts] = useState([]);
  const [defaultJournal, setDefaultJournal] = useState("");
  const [monthlyTarget, setMonthlyTarget] = useState("");

  /* exchanges */
  /* live exchange sync (Binance / Bybit) */
  const [exchStatus, setExchStatus] = useState({ pro: false, exchanges: {} });
  const [syncModal, setSyncModal] = useState(null); // 'binance' | 'bybit' | 'tradovate' | null
  const loadExchangeStatus = async () => {
    try {
      const res = await axios.get(`${API_BASE}/api/integrations/exchange/status`, { withCredentials: true });
      setExchStatus(res.data || { pro: false, exchanges: {} });
    } catch { /* not signed in / offline — leave defaults */ }
  };
  useEffect(() => { loadExchangeStatus(); }, []);

  /* backup & restore (Google Drive) */
  const driveReady = isDriveConfigured();
  const [lastBackup, setLastBackup] = useState(null);
  const [lastRestore, setLastRestore] = useState(null);
  const [backingUp, setBackingUp] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [askRestore, setAskRestore] = useState(false);

  useEffect(() => {
    const loadSub = async () => {
      try {
        const ud = await getFromIndexedDB("user-data");
        setSub(ud?.subscription || user?.subscription || null);
      } catch { setSub(user?.subscription || null); }
    };
    loadSub();
    window.addEventListener("jx-sub-changed", loadSub);
    return () => window.removeEventListener("jx-sub-changed", loadSub);
  }, [user]);

  useEffect(() => {
    (async () => {
      try {
        const userData = await getFromIndexedDB("user-data");
        setAccounts(userData?.accounts || []);
        const cachedAvatar = userData?.avatarUrl || (typeof window !== "undefined" && localStorage.getItem("jx-avatar")) || "";
        if (cachedAvatar && !user?.avatarUrl) setAvatarUrl(cachedAvatar);
        // Base (display) currency defaults to the ACTIVE journal's currency;
        // an explicit override (jx-display-currency) wins if the user set one.
        const accId = (typeof window !== "undefined" && (Cookies.get("accountId") || localStorage.getItem("jx-default-journal"))) || "";
        const acc = (userData?.accounts || []).find((a) => a._id === accId) || (userData?.accounts || [])[0];
        const journalCur = (acc?.currency || "USD").toUpperCase();
        const override = localStorage.getItem("jx-display-currency");
        setBaseCurrency(override || journalCur);
      } catch {}
    })();
    if (user?.name) {
      setName(user.name);
      setInitialName(user.name);
    }
    setDefaultJournal(localStorage.getItem("jx-default-journal") || Cookies.get("accountId") || "");
    setMonthlyTarget(localStorage.getItem("jx-monthly-target") || "");
    setLastBackup(localStorage.getItem("jx-last-backup"));
    setLastRestore(localStorage.getItem("jx-last-restore"));
  }, [user]);

  const fmtWhen = (iso) => {
    if (!iso) return "Never";
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? "Never" : d.toLocaleString();
  };

  const doBackup = async () => {
    setBackingUp(true);
    try {
      // interactive:true → uses the silent token when already connected (no
      // popup); only prompts if Drive was never connected.
      const when = await backupToDrive({ interactive: true });
      setLastBackup(when);
      flash("success", "Backup saved to Google Drive");
    } catch (e) {
      flash(
        "danger",
        e.message === "not-configured"
          ? "Google Drive backup isn't set up yet"
          : e.message || "Backup failed, try again",
      );
    } finally {
      setBackingUp(false);
    }
  };

  const doRestore = async () => {
    setRestoring(true);
    try {
      const { restoredAt } = await restoreFromDrive({ interactive: true });
      setLastRestore(restoredAt);
      flash("success", "Your data is back. Reloading…");
      setTimeout(() => window.location.reload(), 1200);
    } catch (e) {
      flash(
        "danger",
        e.message === "no-backup"
          ? "No backup found on your Drive yet"
          : e.message === "in-progress"
            ? "A restore is already running"
            : e.message === "not-configured"
              ? "Google Drive backup isn't set up yet"
              : e.message || "Restore failed, try again",
      );
    } finally {
      setAskRestore(false);
      setRestoring(false);
    }
  };

  const saveProfile = async () => {
    if (!name.trim()) return flash("danger", "Name can't be empty");
    setSavingProfile(true);
    try {
      const fd = new FormData();
      fd.append("name", name.trim());
      fd.append("baseCurrency", baseCurrency);
      const res = await axios.put(`${API_BASE}/api/auth/update-profile`, fd, { withCredentials: true });
      const profile = res.data?.profile;
      try {
        const userData = (await getFromIndexedDB("user-data")) || {};
        await saveToIndexedDB("user-data", { ...userData, ...profile });
      } catch {}
      localStorage.setItem("userName", profile?.name || name.trim());
      setInitialName(profile?.name || name.trim());
      flash("success", "Profile updated");
    } catch (err) {
      console.error(err);
      flash("danger", err.response?.data?.message || "Could not save profile");
    } finally {
      setSavingProfile(false);
    }
  };

  const onAvatarSaved = async (profile) => {
    const url = profile?.avatarUrl || "";
    setAvatarUrl(url);
    try {
      const userData = (await getFromIndexedDB("user-data")) || {};
      await saveToIndexedDB("user-data", { ...userData, avatarUrl: url });
    } catch {}
    try {
      if (url) localStorage.setItem("jx-avatar", url);
    } catch {}
    window.dispatchEvent(new CustomEvent("jx-avatar-changed", { detail: url }));
    flash("success", "Profile photo updated");
  };

  const pickDefaultJournal = (id) => {
    setDefaultJournal(id);
    localStorage.setItem("jx-default-journal", id);
    Cookies.set("accountId", id, { expires: 365 });
    Cookies.set("selectedAccount", id, { expires: 365 });
    flash("success", "New trades go to this journal now");
  };

  const logout = () => {
    Cookies.remove("userId");
    Cookies.remove("accountId");
    Cookies.remove("isVerified");
    window.location.href = "/login";
  };

  const visibleTabs = SETTINGS_TABS.filter((t) => t.id !== "backup" || driveReady);

  const active = isMobile ? mobileSection : tab;
  const cur = SETTINGS_TABS.find((t) => t.id === active);

  const planRaw = (sub?.plan || "free").toLowerCase();
  const planName = sub?.status !== "active" ? "Free" : planRaw.includes("lifetime") ? "Lifetime" : planRaw.includes("pro") ? "Pro" : "Free";
  const journal = (() => {
    const id = defaultJournal || (typeof window !== "undefined" ? Cookies.get("accountId") : "");
    return (accounts.find((x) => x._id === id) || accounts[0])?.name || "Default journal";
  })();
  const connected = Object.values(exchStatus.exchanges || {}).filter((x) => x?.connected).length;
  const themeChoice = <Choice label="Theme" value={theme} onChange={(t) => theme !== t && toggleTheme()} options={[["light", "Light", "gold"], ["dark", "Dark", "gold"]]} />;

  const pickCurrency = (c) => {
    /* only changes what is shown: each journal keeps its own currency */
    setBaseCurrency(c);
    localStorage.setItem("jx-display-currency", c);
    window.dispatchEvent(new CustomEvent("jx-currency-changed", { detail: c }));
    flash("success", `Amounts now show in ${c}`);
  };
  const saveTarget = (e) => {
    e.preventDefault();
    const n = Number(monthlyTarget);
    if (!n || n <= 0) return flash("danger", "Enter a target above 0");
    try {
      localStorage.setItem("jx-monthly-target", String(n));
      window.dispatchEvent(new CustomEvent("jx-target-changed", { detail: n }));
      flash("success", `Monthly target set to ${getCurrencySymbol(baseCurrency)}${n.toLocaleString()}`);
    } catch (err) {
      console.error(err);
      flash("danger", "That did not save on this device");
    }
    return undefined;
  };

  const sections = {
    profile: () => (
      <>
        <div className={s.who} data-tone="gold">
          <button type="button" className={s.photo} onClick={() => setShowAvatar(true)} aria-label={avatarUrl ? "Change your photo" : "Add a photo"}>
            <Avatar url={avatarUrl} name={name} size={68} />
            <span aria-hidden="true"><Camera size={14} /></span>
          </button>
          <div>
            <b>{initialName || "Your name"}</b>
            <small>{planName} plan</small>
          </div>
        </div>
        <form className={s.inline} onSubmit={(e) => { e.preventDefault(); if (profileDirty && !savingProfile) saveProfile(); }}>
          <Field label="Name" value={name} maxLength={60} required autoComplete="name" onChange={(e) => setName(e.target.value)} />
          <button type="submit" className={`st-btn st-btn--sm ${profileDirty ? "st-btn--gold" : ""}`} disabled={savingProfile || !profileDirty}>{savingProfile ? "Saving…" : "Save"}</button>
        </form>
        <p className={s.hint}>You sign in with {user?.email || "your email"}, so it cannot be changed here.</p>
        {!isMobile && (
          <ul className={s.rows}>
            <li>
              <div><b>{journal}</b><small>The journal you are in</small></div>
              <button type="button" className={`st-link ${s.plain}`} onClick={() => onSwitchJournal?.()} disabled={!onSwitchJournal}>Switch</button>
            </li>
            <li><div><b>Theme</b></div><div data-seg="">{themeChoice}</div></li>
            <li><div><b>Log out</b><small>On this device</small></div><button type="button" className="st-btn st-btn--sm" onClick={logout}>Log out</button></li>
          </ul>
        )}
      </>
    ),
    billing: () => <PlanLimitsCard />,
    rules: () => <TradingRules onToast={flash} />,
    refer: () => <Refer userId={user?._id || user?.id} />,
    preferences: () => (
      <>
        <div className={s.group}>
          <span>New trades go to</span>
          <Dropdown value={defaultJournal} onChange={pickDefaultJournal} label="Your journals" placeholder="Pick a journal" options={accounts.map((a) => ({ value: a._id, label: a.name, hint: a.currency }))} triggerStyle={{ height: 48 }} />
        </div>
        <div className={s.group}>
          <span id="jx-cur">Show amounts in</span>
          <div className={s.chips} role="group" aria-labelledby="jx-cur">
            {CURRENCIES.map((c) => <button key={c} type="button" data-tone="gold" aria-pressed={baseCurrency === c} onClick={() => pickCurrency(c)}>{getCurrencySymbol(c)} {c}</button>)}
          </div>
          <p className={s.hint}>Only changes what you see. Each journal keeps its own currency.</p>
        </div>
        <form className={s.group} onSubmit={saveTarget}>
          <div className={s.inline}>
            <Field label="Monthly profit target" pre={getCurrencySymbol(baseCurrency)} type="number" min="0" placeholder="1500" value={monthlyTarget} onChange={(e) => setMonthlyTarget(e.target.value)} />
            <button type="submit" className="st-btn st-btn--sm">Set</button>
          </div>
          <p className={s.hint}>Your progress shows on the overview.</p>
        </form>
      </>
    ),
    backup: () => driveReady && (
      <ul className={s.rows}>
        <li>
          <div><b>Back up</b><small>Last one: {fmtWhen(lastBackup)}</small></div>
          <button type="button" className="st-btn st-btn--sm st-btn--gold" onClick={doBackup} disabled={backingUp || restoring}>{backingUp ? "Backing up…" : "Back up now"}</button>
        </li>
        <li>
          <div><b>Restore</b><small>Last one: {fmtWhen(lastRestore)}</small></div>
          <button type="button" className="st-btn st-btn--sm" onClick={() => setAskRestore(true)} disabled={backingUp || restoring}>{restoring ? "Restoring…" : "Restore"}</button>
        </li>
      </ul>
    ),
    notifications: () => (
      <div className={s.none}>
        <b>We are still building these</b>
        <p>A nudge when your session opens, a summary at the end of the day, and a weekly recap.</p>
      </div>
    ),
    integrations: () => (
      <>
        <ul className={s.rows}>
          {EXCHANGES.map(([id, title, kind]) => {
            const st = exchStatus.exchanges?.[id] || {};
            const synced = st.lastSyncAt && new Date(st.lastSyncAt).toLocaleDateString(undefined, { day: "numeric", month: "short" });
            return (
              <li key={id}>
                <div><b>{title}</b><small>{st.connected ? `Key ending ${st.keyHint || "hidden"}${synced ? `, last sync ${synced}` : ""}` : kind}</small></div>
                {st.connected && <span className={s.pill} data-tone="win">Connected</span>}
                <button type="button" className="st-btn st-btn--sm" onClick={() => setSyncModal(id)}>{st.connected ? "Manage" : exchStatus.pro ? "Connect" : "Get Pro"}</button>
              </li>
            );
          })}
        </ul>
        <div className={s.group}>
          <h2 className={s.h3}>Bring in a file instead</h2>
          <p>For {BY_FILE.slice(0, -1).join(", ")} or {BY_FILE.at(-1)}, export your trades as a CSV and add the file here. {onNavigate && <button type="button" className={`st-link ${s.plain}`} style={{ minHeight: 0 }} onClick={() => onNavigate("importexport")}>Import trades</button>}</p>
        </div>
        <p className={s.hint}>We are building {COMING.join(" and ")} connections.</p>
      </>
    ),
  };

  return (
    <div ref={root} className={`st st-over jxs ${s.root} ${isMobile ? "jx-settings--mobile" : ""}`} data-phone={isMobile || undefined}>
      <Toast toast={toast} />

      {!isMobile && (
        <nav className={s.nav} aria-label="Settings">
          {visibleTabs.map((t) => <button key={t.id} type="button" aria-current={tab === t.id ? "page" : undefined} onClick={() => setTab(t.id)}>{t.label}</button>)}
        </nav>
      )}

      {isMobile && !cur && (
        <div className={s.hub}>
          <h1 className={s.h1}>Settings</h1>
          <button type="button" className={s.who} data-tone="gold" onClick={() => openMobileSection("profile")}>
            <Avatar url={avatarUrl} name={name} size={54} />
            <span><b>{name || "Your name"}</b><small>{user?.email || ""}</small></span>
            <ChevronRight size={20} aria-hidden="true" />
          </button>

          <section className={s.set}>
            <h2 className={s.h3}>Trading</h2>
            <ul>
              <Item icon={Wallet} tone="gold" label={journal} value="Switch" onClick={onSwitchJournal} disabled={!onSwitchJournal} />
              <Item icon={SlidersHorizontal} tone="violet" label="Preferences" value={baseCurrency} onClick={() => openMobileSection("preferences")} />
              <Item icon={ListChecks} tone="win" label="Trading rules" value={tradingRules?.length || "None"} onClick={() => openMobileSection("rules")} />
              <Item icon={Plug} tone="plan" label="Exchanges" value={connected ? `${connected} on` : exchStatus.pro ? "" : "Pro"} onClick={() => openMobileSection("integrations")} />
              {onNavigate && <Item icon={ArrowUpDown} tone="peach" label="Import and export" onClick={() => onNavigate("importexport")} />}
              {onNavigate && <Item icon={Share2} tone="violet" label="Share your results" onClick={() => onNavigate("share")} />}
            </ul>
          </section>

          {onNavigate && (
            <section className={s.set}>
              <h2 className={s.h3}>Tools</h2>
              <ul>
                <Item icon={Calculator} tone="gold" label="Calculators" onClick={() => onNavigate("tools")} />
                <Item icon={BookOpen} tone="plan" label="Learn" onClick={() => onNavigate("blogs")} />
              </ul>
            </section>
          )}

          <section className={s.set}>
            <h2 className={s.h3}>Account</h2>
            <ul>
              <Item icon={CreditCard} tone="gold" label="Plan and billing" value={planName} onClick={() => openMobileSection("billing")} />
              <li><div className={s.item}><i data-tone="violet" aria-hidden="true"><Palette size={19} /></i><span>Theme</span><div>{themeChoice}</div></div></li>
              {driveReady && <Item icon={CloudUpload} tone="plan" label="Backup" value={lastBackup ? "On" : "Never"} onClick={() => openMobileSection("backup")} />}
              <Item icon={Bell} tone="peach" label="Notifications" value="Soon" onClick={() => openMobileSection("notifications")} />
            </ul>
          </section>

          <section className={s.set}>
            <h2 className={s.h3}>Help</h2>
            <ul>
              {onSupport && <Item icon={LifeBuoy} tone="plan" label="Support" onClick={() => onSupport()} />}
              <Item icon={Gift} tone="win" label="Invite a friend" onClick={() => openMobileSection("refer")} />
              <Item icon={LogOut} tone="none" label="Log out" onClick={logout} />
            </ul>
          </section>
        </div>
      )}

      {cur && (
        <div className={s.sec}>
          {isMobile ? (
            <div>
              <div className="jx-settings__mhead">
                <button type="button" className="jx-settings__mback" onClick={closeMobileSection} aria-label="Back to settings"><ChevronLeft size={20} /></button>
                <h1 className="jx-settings__mtitle">{cur.label}</h1>
              </div>
              <p>{cur.sub}</p>
            </div>
          ) : (
            <div className={s.head}>
              <Title className={s.h2}>{cur.label}</Title>
              <p>{cur.sub}</p>
            </div>
          )}
          {sections[cur.id]()}
        </div>
      )}

      <PhotoWindow open={showAvatar} currentUrl={avatarUrl} name={name} onClose={() => setShowAvatar(false)} onSaved={onAvatarSaved} />
      <ConfirmDialog
        open={askRestore} variant="danger" title="Restore your backup?" confirmLabel="Restore" loading={restoring}
        message="What is saved on this device now is replaced with your last Google Drive backup."
        onClose={() => setAskRestore(false)} onConfirm={doRestore}
      />
      <ExchangeSyncModal
        open={!!syncModal}
        exchange={syncModal}
        status={syncModal ? exchStatus.exchanges?.[syncModal] : null}
        isPro={exchStatus.pro}
        onClose={() => setSyncModal(null)}
        onChanged={loadExchangeStatus}
      />
    </div>
  );
}
