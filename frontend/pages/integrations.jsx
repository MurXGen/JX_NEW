/* /integrations: connect Binance futures with a read-only key, check the trades
   it finds, then import them. CSV import for everything else is explained below.
   Keys stay in this browser (localStorage), as before. */

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/router";
import axios from "axios";
import SiteShell from "@/components/site/SiteShell";
import SiteHead, { crumbLd } from "@/components/site/SiteHead";
import PageHero from "@/components/site/PageHero";
import { Field } from "@/components/site/Field";
import { Brokers } from "@/components/site/landing/Sections";
import s from "@/components/site/Page.module.css";

/* the 30-minute background sync the app runs on its own screens */
const BackgroundBinanceSync = dynamic(() => import("@/api/BackgroundBinanceSync"), { ssr: false });

const TITLE = "Broker & Exchange Integrations: Import Your Trades | JournalX";
const DESC = "Bring your trades into JournalX. Sync Binance futures with a read-only key, or upload a CSV from MetaTrader, NinjaTrader, Interactive Brokers and more.";
const API = process.env.NEXT_PUBLIC_API_URL;

const usd = (n) => (Number.isFinite(Number(n)) && n !== null && n !== "" ? `$${Number(n).toFixed(2)}` : "-");
const when = (t) => (t ? new Date(t).toLocaleString(undefined, { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }) : "-");

export default function IntegrationsPage() {
  const router = useRouter();
  const [apiKey, setApiKey] = useState("");
  const [secretKey, setSecretKey] = useState("");
  const [trades, setTrades] = useState(null); // null until a preview has loaded
  const [busy, setBusy] = useState(""); // "", "fetching", "importing", "done"
  const [message, setMessage] = useState(null);
  const [lastSync, setLastSync] = useState(null);

  useEffect(() => {
    setApiKey(localStorage.getItem("binance_api_key") || "");
    setSecretKey(localStorage.getItem("binance_secret_key") || "");
    setLastSync(localStorage.getItem("binance_last_sync"));
    const onSync = (e) => setLastSync(e.detail.lastSync);
    window.addEventListener("binanceSyncCompleted", onSync);
    return () => window.removeEventListener("binanceSyncCompleted", onSync);
  }, []);

  const keep = (key, set) => (v) => { set(v); localStorage.setItem(key, v); };

  const fail = (err, text) => setMessage(err.response?.status === 401
    ? <>Log in first, then connect your exchange. <a className="st-link" href="/login?redirect=%2Fintegrations">Log in</a></>
    : err.response?.data?.message || text);

  const fetchTrades = async (e) => {
    e.preventDefault();
    setBusy("fetching");
    setMessage(null);
    try {
      const res = await axios.post(`${API}/api/integrations/binance/preview`, { apiKey, secretKey }, { withCredentials: true });
      setTrades(res.data.trades || []);
    } catch (err) {
      fail(err, "We could not fetch your trades. Check both keys and try again.");
    }
    setBusy("");
  };

  const importTrades = async () => {
    setBusy("importing");
    setMessage(null);
    try {
      const res = await axios.post(`${API}/api/integrations/binance/import`, { trades }, { withCredentials: true });
      if (res.data.imported > 0) {
        const now = new Date().toISOString();
        localStorage.setItem("binance_last_sync", now);
        setLastSync(now);
        setBusy("done");
        setTimeout(() => router.push("/accounts"), 1500);
        return;
      }
      setMessage("No new trades were imported. They may already be in your journal.");
      setTrades(null);
    } catch (err) {
      fail(err, "The import failed. Please try again.");
    }
    setBusy("");
  };

  return (
    <>
      <SiteHead title={TITLE} desc={DESC} path="/integrations" ld={[crumbLd([["Integrations", "/integrations"]])]} />
      <SiteShell>
        <PageHero
          crumbs={[["Integrations"]]}
          title="Bring your trades in"
          lead="Connect Binance futures with a read-only key and your trades arrive on their own. For any other broker, upload a CSV."
        />
        <section className={s.plansSec} aria-labelledby="binance-title">
          <div className={`st-wrap ${s.tool}`}>
            {!trades ? (
              <div className={s.calc}>
                <form className={s.inputs} onSubmit={fetchTrades}>
                  <h2 id="binance-title" className={s.workedHead}>Binance futures</h2>
                  <Field id="bn-key" label="API key" inputMode="text" spellCheck={false} required value={apiKey} onChange={keep("binance_api_key", setApiKey)} />
                  <Field id="bn-secret" label="Secret key" type="password" inputMode="text" required value={secretKey} onChange={keep("binance_secret_key", setSecretKey)} />
                  <button type="submit" className="st-btn st-btn--gold" disabled={busy === "fetching"}>{busy === "fetching" ? "Fetching your trades" : "Fetch my trades"}</button>
                  {message && <p className={s.status} data-tone="loss" role="alert">{message}</p>}
                </form>
                <div className={s.out} data-tone="gold">
                  <h3>Use a read-only key</h3>
                  <p className={s.say}>In Binance, create an API key and leave trading and withdrawals switched off. JournalX only reads your trade history.</p>
                  <dl className={s.facts}>
                    <div><dt>Can place trades</dt><dd>No</dd></div>
                    <div><dt>Can withdraw</dt><dd>No</dd></div>
                    <div><dt>Keys are kept</dt><dd>In this browser</dd></div>
                    <div><dt>Last sync</dt><dd>{lastSync ? new Date(lastSync).toLocaleString() : "Not synced yet"}</dd></div>
                  </dl>
                </div>
              </div>
            ) : (
              <div className={s.connect}>
                <h2 id="binance-title">Found {trades.length} trades</h2>
                {trades.length > 0 && (
                  <div className={s.preview} tabIndex={0} role="region" aria-label="Trades to import">
                    <table>
                      <thead><tr>{["Symbol", "Side", "Opened", "Closed", "Entry", "Exit", "Size", "Leverage", "Fees", "P&L", "Status"].map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
                      <tbody>
                        {trades.map((t, i) => (
                          <tr key={i} className="st-num">
                            <td><b>{t.symbol}</b></td><td>{t.side || "-"}</td><td>{when(t.openTime)}</td><td>{when(t.closeTime)}</td>
                            <td>{usd(t.entry)}</td><td>{usd(t.exit)}</td><td>{usd(t.size)}</td><td>{t.leverage ? `${t.leverage}x` : "-"}</td><td>{usd(t.fees)}</td>
                            <td className={t.pnl > 0 ? "up" : t.pnl < 0 ? "down" : ""}>{t.pnl ? `${t.pnl > 0 ? "+" : ""}${Number(t.pnl).toFixed(2)}` : "-"}</td><td>{t.status || "-"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {trades.length > 0 && <p>Total fees: <b className="st-num">{usd(trades.reduce((a, t) => a + (Number(t.fees) || 0), 0))}</b></p>}
                {message && <p className={s.status} data-tone="loss" role="alert">{message}</p>}
                {busy === "done" ? (
                  <p className={s.status} data-tone="win" role="status">Your trades are in. Opening your accounts.</p>
                ) : (
                  <div className="st-actions">
                    {trades.length > 0 && <button type="button" className="st-btn st-btn--gold" disabled={busy === "importing"} onClick={importTrades}>{busy === "importing" ? "Importing" : `Import ${trades.length} trades`}</button>}
                    <button type="button" className="st-btn" disabled={busy === "importing"} onClick={() => { setTrades(null); setMessage(null); }}>Back</button>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
        <Brokers />
      </SiteShell>
      <BackgroundBinanceSync />
    </>
  );
}
IntegrationsPage.site = true;
