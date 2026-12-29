"use client";

/* Connect and sync a live exchange or broker (Pro). Enter a read-only key,
   pick markets and period, look at the trades found, then import them. An
   exchange that is already connected can be given a new key or disconnected. */

import { useEffect, useState } from "react";
import axios from "axios";
import { Eye, EyeOff } from "lucide-react";
import Window from "@/components/app/Window";
import { Chips, Choice, Field } from "@/components/app/LogParts";
import { tone, useMoney } from "@/components/app/overviewParts";
import v from "@/components/app/TradeWindows.module.css";
import Toast from "./Toast";

const API_BASE = process.env.NEXT_PUBLIC_API_URL;

const META = {
  binance: {
    name: "Binance",
    apiPage: "https://www.binance.com/en/my/settings/api-management",
    markets: [
      { id: "usdm", label: "USDT-M Futures" },
      { id: "coinm", label: "COIN-M Futures" },
      { id: "spot", label: "Spot" },
    ],
  },
  bybit: {
    name: "Bybit",
    apiPage: "https://www.bybit.com/app/user/api-management",
    markets: [
      { id: "linear", label: "USDT-M (Linear)" },
      { id: "inverse", label: "COIN-M (Inverse)" },
      { id: "spot", label: "Spot" },
    ],
  },
  /* Tradovate needs the account login AND an API key (key ID + secret), and its
     API only shares the current trading day — JournalX collects trades hourly. */
  tradovate: {
    name: "Tradovate",
    apiPage: "https://trader.tradovate.com/",
    login: true,      // username + password fields
    single: true,     // one environment at a time
    noWindow: true,   // no look-back choice (API = current session only)
    keyLabel: "API key ID",
    secretLabel: "API secret",
    marketsLabel: "Account type",
    markets: [
      { id: "live", label: "Live account" },
      { id: "demo", label: "Demo / simulation" },
    ],
  },
};

const WINDOWS = [
  { d: 7, label: "Last 7 days" },
  { d: 90, label: "Last 90 days" },
  { d: 120, label: "Last 120 days" },
];

export default function ExchangeSyncModal({ open, exchange, status, isPro, onClose, onChanged }) {
  const meta = META[exchange] || META.binance;
  const connected = !!status?.connected;

  const [step, setStep] = useState("form"); // form | preview
  const [apiKey, setApiKey] = useState("");
  const [secret, setSecret] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [markets, setMarkets] = useState([meta.markets[0].id]);
  const [windowDays, setWindowDays] = useState(90);
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState([]);
  const [totalPreview, setTotalPreview] = useState(0);
  const [toast, setToast] = useState(null);
  const [showSecret, setShowSecret] = useState(false);
  const flash = (type, msg, ms = 4000) => { setToast({ type, msg }); setTimeout(() => setToast(null), ms); };

  useEffect(() => {
    if (!open) return;
    setStep("form"); setApiKey(""); setSecret(""); setUsername(""); setPassword(""); setShowSecret(false); setPreview([]); setTotalPreview(0);
    setMarkets(status?.markets?.length ? status.markets : [meta.markets[0].id]);
    setWindowDays(WINDOWS.some((w) => w.d === status?.window) ? status.window : 90);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, exchange]);

  const toggleMarket = (id) =>
    meta.single
      ? setMarkets([id])
      : setMarkets((prev) => (prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]));

  /* Upgrade: use the dashboard's single upgrade window when it's listening,
     otherwise go to the pricing page. */
  const openUpgrade = () => {
    if (typeof window !== "undefined" && window.__jxUpgradeHost) {
      window.dispatchEvent(new CustomEvent("jx-open-upgrade", {
        detail: { title: "Unlock exchange & broker sync", sub: `Connect ${meta.name} and import your trades automatically with Pro.` },
      }));
      onClose?.();
    } else {
      window.location.href = "/pricing";
    }
  };

  const apiErr = (err, fallback) => {
    const d = err?.response?.data;
    if (d?.code === "RATE_LIMIT") return d.message;
    if (d?.code === "PRO_REQUIRED") return "Exchange sync is part of Pro.";
    if (d?.code === "AUTH") return d.message || "Those keys were rejected. Use a read-only key.";
    return d?.message || fallback;
  };

  const connect = async () => {
    if (meta.login && (!username.trim() || !password)) return flash("danger", `Enter your ${meta.name} username and password`);
    if (!apiKey.trim() || !secret.trim()) return flash("danger", `Enter both ${(meta.keyLabel || "API key").toLowerCase()} and ${(meta.secretLabel || "secret").toLowerCase()}`);
    if (!markets.length) return flash("danger", "Pick at least one market");
    setLoading(true);
    try {
      const res = await axios.post(
        `${API_BASE}/api/integrations/exchange/${exchange}/connect`,
        {
          apiKey: apiKey.trim(), secret: secret.trim(), markets, window: windowDays,
          ...(meta.login ? { username: username.trim(), password } : {}),
        },
        { withCredentials: true },
      );
      setPreview(res.data?.preview || []);
      setTotalPreview(res.data?.totalPreview || 0);
      setStep("preview");
      onChanged?.();
      if (!(res.data?.preview || []).length)
        flash("info", meta.noWindow
          ? `Connected. No closed trades today yet; new ones come in every hour.`
          : `Connected. No closed trades in the last ${windowDays} days`);
    } catch (err) {
      flash("danger", apiErr(err, "Could not connect. Check the key and the secret."));
    } finally {
      setLoading(false);
    }
  };

  const sync = async () => {
    setLoading(true);
    try {
      const res = await axios.post(
        `${API_BASE}/api/integrations/exchange/${exchange}/sync`,
        {}, { withCredentials: true },
      );
      const n = res.data?.imported ?? 0;
      flash("success", n ? `${n} new trade${n === 1 ? "" : "s"} synced${res.data.skipped ? `, ${res.data.skipped} already logged` : ""}` : "No new trades since last time");
      onChanged?.();
      if (n) setTimeout(() => window.location.reload(), 1200);
      else setLoading(false);
    } catch (err) {
      flash("danger", apiErr(err, "Sync failed, try again"));
      setLoading(false);
    }
  };

  const disconnect = async () => {
    setLoading(true);
    try {
      await axios.post(`${API_BASE}/api/integrations/exchange/${exchange}/disconnect`, {}, { withCredentials: true });
      flash("success", `${meta.name} disconnected`);
      onChanged?.();
      setTimeout(() => onClose?.(), 700);
    } catch (err) {
      flash("danger", "Could not disconnect");
      setLoading(false);
    }
  };

  const marketLabel = (id) => meta.markets.find((m) => m.id === id)?.label || id;
  const previewNet = preview.reduce((a, t) => a + Number(t.pnl || 0), 0);
  const previewWins = preview.filter((t) => Number(t.pnl || 0) > 0).length;
  const lastSync = status?.lastSyncAt
    ? new Date(status.lastSyncAt).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })
    : null;

  const money = useMoney("");
  const day = (x) => new Date(x).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  const review = step === "preview";

  return (
    <Window
      open={!!open} onClose={onClose} busy={loading} onBack={review ? () => setStep("form") : undefined}
      title={review ? `Your ${meta.name} trades` : connected ? meta.name : `Connect ${meta.name}`}
      sub={!isPro || review ? undefined : connected ? [`Connected with the key ending ${status.keyHint}`, lastSync && `last sync ${lastSync}`].filter(Boolean).join(", ") : "You see the trades before anything is imported."}
      foot={!isPro ? (
        <>
          <span className={v.gap} />
          <button type="button" className="st-btn st-btn--sm st-btn--gold" onClick={openUpgrade}>See Pro</button>
        </>
      ) : (
        <>
          {connected && !review && <button type="button" className={`st-btn st-btn--sm ${v.bad}`} onClick={disconnect} disabled={loading}>Disconnect</button>}
          <span className={v.gap} />
          {review
            ? <button type="button" className="st-btn st-btn--sm st-btn--gold" onClick={sync} disabled={loading}>{loading ? "Importing…" : totalPreview ? `Import ${totalPreview} trade${totalPreview === 1 ? "" : "s"}` : "Check again"}</button>
            : <button type="button" className="st-btn st-btn--sm st-btn--gold" onClick={connect} disabled={loading}>{loading ? "Connecting…" : connected ? "Use new key" : "Connect"}</button>}
        </>
      )}
    >
      <Toast toast={toast} />
      {!isPro ? (
        <p>With Pro, JournalX brings in your closed {meta.name} trades by itself, so there is nothing to type or upload. It also works with Binance, Bybit and Tradovate.</p>
      ) : !review ? (
        <div className={v.steps3}>
          <section>
            <h3>1. Make a read-only key</h3>
            {meta.login ? (
              <>
                <p>In {meta.name}, open Application Settings, then API Access, and generate a key. Set it to read-only and copy the key ID and the secret: the secret is shown only once.</p>
                <p className={v.quiet}>This needs the API Access add-on on a live account. Most prop-firm accounts cannot create keys.</p>
              </>
            ) : <p>Turn on read permission only. Leave trading and withdrawals off.</p>}
            <a href={meta.apiPage} target="_blank" rel="noopener noreferrer" className="st-link">Open {meta.name}</a>
          </section>
          <section>
            <h3>2. {meta.login ? "Enter your login and the key" : "Paste the key and the secret"}</h3>
            {meta.login && (
              <div className={v.two}>
                <Field label={`${meta.name} username`} type="text" spellCheck={false} value={username} onChange={(e) => setUsername(e.target.value)} />
                <Field label={`${meta.name} password`} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
            )}
            <div className={v.two}>
              <Field label={meta.keyLabel || "API key"} type="password" spellCheck={false} value={apiKey} onChange={(e) => setApiKey(e.target.value)} />
              <Field
                label={meta.secretLabel || "API secret"} type={showSecret ? "text" : "password"} spellCheck={false} value={secret} onChange={(e) => setSecret(e.target.value)}
                post={<button type="button" className={v.show} aria-pressed={showSecret} aria-label={showSecret ? "Hide secret" : "Show secret"} onClick={() => setShowSecret((x) => !x)}>{showSecret ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}</button>}
              />
            </div>
          </section>
          <section>
            <h3>3. Choose what to bring in</h3>
            {meta.single
              ? <Choice show label={meta.marketsLabel} value={markets[0]} onChange={toggleMarket} options={meta.markets.map((m) => [m.id, m.label])} />
              : <Chips label="Markets" options={meta.markets.map((m) => m.label)} value={markets.map(marketLabel)} onChange={(name) => toggleMarket(meta.markets.find((m) => m.label === name).id)} />}
            {meta.noWindow
              ? <p className={v.quiet}>{meta.name} shares only today&apos;s trades, so JournalX checks every hour. For older ones, use a file on the Import and export page.</p>
              : <Choice show label="How far back" value={windowDays} onChange={setWindowDays} options={WINDOWS.map((x) => [x.d, `${x.d} days`])} />}
          </section>
          <p className={v.quiet}>Your {meta.login ? "login and key are" : "key is"} stored encrypted and only used to read closed trades.{meta.login && ` JournalX keeps one ${meta.name} session open to do that.`}</p>
        </div>
      ) : (
        <div className={v.stack}>
          <p className={v.big}>
            <b>{totalPreview} trade{totalPreview === 1 ? "" : "s"}</b> {meta.noWindow ? "from today" : `in the last ${windowDays} days`}, {markets.map(marketLabel).join(" and ")}.
            {preview.length > 0 && <> {preview.length < totalPreview ? `The latest ${preview.length}` : "Together they"} made <b className={tone(previewNet)}>{money.full(previewNet, true)}</b>, {Math.round((previewWins / preview.length) * 100)}% won.</>}
          </p>
          {preview.length > 0 ? (
            <ul className={v.rows}>
              {preview.map((t, i) => (
                <li key={t.externalId || i}>
                  <div>
                    <b>{t.symbol}</b>
                    <span>{[t.direction === "long" ? "Long" : "Short", t.entry && `in at ${Number(t.entry).toLocaleString()}`, t.exit && `out at ${Number(t.exit).toLocaleString()}`, t.closeTime && day(t.closeTime)].filter(Boolean).join(", ")}</span>
                  </div>
                  <b className={`st-num ${tone(Number(t.pnl))}`}>{money.full(t.pnl, true)}</b>
                </li>
              ))}
            </ul>
          ) : <p>{meta.noWindow ? "New trades are picked up every hour." : "Try a longer period or another market."}</p>}
          <p className={v.quiet}>Trades you already logged are skipped.</p>
        </div>
      )}
    </Window>
  );
}
