"use client";

/* Import from an exchange with a read-only key (Binance). Platforms without a
   live connection get directions to a file import instead. */

import { useState } from "react";
import axios from "axios";
import Window from "@/components/app/Window";
import { Field } from "@/components/app/LogParts";
import { Tick } from "@/components/app/TradeRows";
import { tone, useMoney } from "@/components/app/overviewParts";
import v from "@/components/app/TradeWindows.module.css";
import Toast from "./Toast";

const API_BASE = process.env.NEXT_PUBLIC_API_URL;

/* All platforms are listed and selectable. `autoImport` = a live key-based
   auto-import backend (Binance today). For the others, the connect dialog
   sends users to the platform's API/statement page and the CSV importer. */
export const PLATFORMS = [
  // ---- Crypto exchanges ----
  { id: "binance", name: "Binance", kind: "crypto", live: true, autoImport: true, apiPage: "https://www.binance.com/en/my/settings/api-management", fields: [{ key: "apiKey", label: "API key" }, { key: "secretKey", label: "API secret" }], note: "Read-only futures key recommended" },
  { id: "bybit", name: "Bybit", kind: "crypto", live: true, apiPage: "https://www.bybit.com/app/user/api-management" },
  { id: "okx", name: "OKX", kind: "crypto", live: true, apiPage: "https://www.okx.com/account/my-api" },
  { id: "coinbase", name: "Coinbase", kind: "crypto", live: true, apiPage: "https://www.coinbase.com/settings/api" },
  { id: "kraken", name: "Kraken", kind: "crypto", live: true, apiPage: "https://www.kraken.com/u/security/api" },
  { id: "kucoin", name: "KuCoin", kind: "crypto", live: true, apiPage: "https://www.kucoin.com/account/api" },
  { id: "bitget", name: "Bitget", kind: "crypto", live: true, apiPage: "https://www.bitget.com/account/newapi" },
  { id: "gate", name: "Gate.io", kind: "crypto", live: true, apiPage: "https://www.gate.io/myaccount/api_key_manage" },
  { id: "mexc", name: "MEXC", kind: "crypto", live: true, apiPage: "https://www.mexc.com/user/openapi" },
  // ---- Forex & prop-firm platforms (in development: OAuth / platform login) ----
  { id: "ctrader", name: "cTrader", kind: "prop", live: true, auth: "oauth", note: "Sign in with your cTrader ID (Spotware Open API)", apiPage: "https://openapi.ctrader.com/" },
  { id: "matchtrader", name: "Match-Trader", kind: "prop", live: true, auth: "platform", note: "Sign in with your broker or prop-firm Match-Trader login" },
  // ---- Stock / forex / futures brokers ----
  { id: "mt4", name: "MetaTrader 4", kind: "mt", live: true, statement: true },
  { id: "mt5", name: "MetaTrader 5", kind: "mt", live: true, statement: true },
  { id: "ibkr", name: "Interactive Brokers", kind: "broker", live: true, apiPage: "https://www.interactivebrokers.com/en/trading/ib-api.php" },
  { id: "oanda", name: "OANDA", kind: "broker", live: true, apiPage: "https://www.oanda.com/account/tpa/personal_token" },
  { id: "zerodha", name: "Zerodha", kind: "broker", live: true, apiPage: "https://kite.trade/" },
  { id: "angelone", name: "Angel One", kind: "broker", live: true, apiPage: "https://smartapi.angelbroking.com/" },
  { id: "webull", name: "Webull", kind: "broker", live: true, statement: true },
  { id: "tradovate", name: "Tradovate", kind: "broker", live: true, apiPage: "https://api.tradovate.com/" },
];

export default function ExchangeConnectModal({ open, platform, onClose, onImported }) {
  const meta = PLATFORMS.find((p) => p.id === platform) || PLATFORMS[0];
  const [creds, setCreds] = useState({});
  const [step, setStep] = useState("credentials"); // credentials | preview
  const [loading, setLoading] = useState(false);
  const [activities, setActivities] = useState([]);
  const [selected, setSelected] = useState(new Set());
  const [toast, setToast] = useState(null);
  const flash = (type, msg, ms = 3500) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), ms);
  };

  const reset = () => {
    setCreds({});
    setStep("credentials");
    setActivities([]);
    setSelected(new Set());
  };

  const connect = async () => {
    if (meta.fields.some((f) => !creds[f.key]?.trim())) {
      return flash("danger", "Fill in the key and the secret first");
    }
    setLoading(true);
    try {
      const res = await axios.post(
        `${API_BASE}/api/integrations/binance/preview`,
        { apiKey: creds.apiKey.trim(), secretKey: creds.secretKey.trim() },
        { withCredentials: true },
      );
      const trades = res.data?.trades || [];
      /* connection is valid, persist for auto-import */
      localStorage.setItem("binance_api_key", creds.apiKey.trim());
      localStorage.setItem("binance_secret_key", creds.secretKey.trim());
      if (localStorage.getItem("binance_auto_sync") === null) {
        localStorage.setItem("binance_auto_sync", "1");
      }
      setActivities(trades);
      setSelected(new Set(trades.map((_, i) => i)));
      setStep("preview");
      if (!trades.length) flash("info", "Connected. There were no trades in the last 7 days.");
    } catch (err) {
      console.error("Exchange connect failed:", err);
      flash("danger", err.response?.data?.message || "Could not connect. Check the key and the secret.");
    } finally {
      setLoading(false);
    }
  };

  const doImport = async () => {
    const list = activities.filter((_, i) => selected.has(i));
    if (!list.length) return flash("danger", "Select at least one trade");
    setLoading(true);
    try {
      const res = await axios.post(
        `${API_BASE}/api/integrations/binance/import`,
        { trades: list },
        { withCredentials: true },
      );
      flash("success", `${res.data?.imported ?? list.length} trades imported`);
      onImported?.();
      setTimeout(() => window.location.reload(), 1200);
    } catch (err) {
      console.error("Import failed:", err);
      flash("danger", err.response?.data?.message || "Import failed, try again");
      setLoading(false);
    }
  };

  const allSelected = selected.size === activities.length && activities.length > 0;

  const money = useMoney("$");
  const close = () => { reset(); onClose?.(); };
  const pick = (i) => setSelected((prev) => {
    const next = new Set(prev);
    if (!next.delete(i)) next.add(i);
    return next;
  });
  const day = (x) => new Date(x).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  const preview = step === "preview";
  const keys = meta.live && meta.autoImport;

  return (
    <Window
      open={!!open} onClose={close} busy={loading} title={preview ? "Choose what to import" : keys ? `Connect ${meta.name}` : `Import from ${meta.name}`}
      onBack={preview ? () => setStep("credentials") : undefined}
      foot={keys && (
        <>
          <span className={v.gap} />
          {preview
            ? <button type="button" className="st-btn st-btn--sm st-btn--gold" onClick={doImport} disabled={loading || !selected.size}>{loading ? "Importing…" : `Import ${selected.size} trade${selected.size === 1 ? "" : "s"}`}</button>
            : <button type="button" className="st-btn st-btn--sm st-btn--gold" onClick={connect} disabled={loading}>{loading ? "Connecting…" : "Connect"}</button>}
        </>
      )}
    >
      <Toast toast={toast} />
      <div className={v.stack}>
        {!keys ? (
          <>
            <p>
              {meta.kind === "mt"
                ? `In ${meta.name}, open Account History, right-click it, choose Report and save the file. Copy those trades into our template on the Import and export page.`
                : `JournalX cannot connect to ${meta.name} by itself yet. Export your trade history there, copy it into our template, and upload it on the Import and export page.`}
            </p>
            {meta.apiPage && <p><a className="st-link" href={meta.apiPage} target="_blank" rel="noopener noreferrer">Open {meta.name}</a></p>}
          </>
        ) : !preview ? (
          <>
            <p>Make a key with read permission only, and leave trading and withdrawals off. {meta.apiPage && <a className="st-link" href={meta.apiPage} target="_blank" rel="noopener noreferrer">Open the {meta.name} key page</a>}</p>
            {meta.fields.map((f) => (
              <Field key={f.key} label={f.label} type="password" value={creds[f.key] || ""} onChange={(e) => setCreds((c) => ({ ...c, [f.key]: e.target.value }))} />
            ))}
            <p className={v.quiet}>The keys are kept in this browser and are only used to fetch your trades.</p>
          </>
        ) : (
          <>
            {activities.length > 0 ? (
              <ul className={v.rows}>
                <li>
                  <Tick on={allSelected || (selected.size ? "mixed" : false)} label="Select all" onChange={() => setSelected(allSelected ? new Set() : new Set(activities.map((_, i) => i)))} />
                  <div><b>Select all</b></div><span className="st-num">{selected.size} of {activities.length}</span>
                </li>
                {activities.map((t, i) => {
                  const pnl = Number(t.pnl ?? t.unrealizedPnl ?? 0);
                  return (
                    <li key={i}>
                      <Tick on={selected.has(i)} label={`Import ${t.symbol}`} onChange={() => pick(i)} />
                      <div>
                        <b>{t.symbol}</b>
                        <span>{[t.side === "LONG" ? "Long" : "Short", t.status === "OPEN" && "still open", t.entry && `in at ${Number(t.entry).toLocaleString()}`, t.exit && `out at ${Number(t.exit).toLocaleString()}`, t.closeTime && day(t.closeTime)].filter(Boolean).join(", ")}</span>
                      </div>
                      <b className={`st-num ${tone(pnl)}`}>{money.full(pnl, true)}</b>
                    </li>
                  );
                })}
              </ul>
            ) : <p>There were no trades in the last 7 days.</p>}
            <p className={v.quiet}>A trade you imported before is replaced, not added twice.</p>
          </>
        )}
      </div>
    </Window>
  );
}
