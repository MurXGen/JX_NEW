"use client";

/* Make a public, read-only link to your trades. The trades are written into the
   link itself, which TinyURL then shortens. The public page is /view-trades. */

import { useMemo, useState } from "react";
import { tone, useMoney } from "@/components/app/overviewParts";
import d from "@/components/app/Data.module.css";
import Toast from "./Toast";

const RANGES = [
  { id: "7", label: "Last 7 days", days: 7 },
  { id: "30", label: "Last 30 days", days: 30 },
  { id: "90", label: "Last 90 days", days: 90 },
  { id: "all", label: "All time", days: null },
];

export default function SharePanel({ trades = [], accountName = "My journal", currencySymbol = "$" }) {
  const [range, setRange] = useState("30");
  const [shortUrl, setShortUrl] = useState("");
  const [fullUrl, setFullUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState(null);
  const flash = (type, msg, ms = 3000) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), ms);
  };

  const filtered = useMemo(() => {
    const closed = trades.filter((t) => t.closeTime);
    const r = RANGES.find((x) => x.id === range);
    if (!r?.days) return closed;
    const from = Date.now() - r.days * 864e5;
    return closed.filter((t) => new Date(t.closeTime).getTime() >= from);
  }, [trades, range]);

  const stats = useMemo(() => {
    const total = filtered.length;
    const wins = filtered.filter((t) => t.pnl > 0).length;
    const net = filtered.reduce((s, t) => s + (Number(t.pnl) || 0), 0);
    return { total, winRate: total ? ((wins / total) * 100).toFixed(1) : "0", net };
  }, [filtered]);

  const generate = async () => {
    if (!filtered.length) return flash("danger", "There are no closed trades in this period");
    setBusy(true);
    setShortUrl("");
    try {
      const shareData = filtered.map((t) => ({
        symbol: t.symbol, direction: t.direction, quantityUSD: t.quantityUSD,
        leverage: t.leverage, totalQuantity: t.totalQuantity, tradeStatus: t.tradeStatus,
        feeAmount: t.feeAmount, pnlAfterFee: t.pnlAfterFee, pnl: t.pnl,
        openTime: t.openTime, closeTime: t.closeTime, duration: t.duration,
        rulesFollowed: t.rulesFollowed, reason: t.reason, rr: t.rr,
        avgEntryPrice: t.avgEntryPrice, avgExitPrice: t.avgExitPrice,
      }));
      const dataString = JSON.stringify({
        trades: shareData,
        meta: {
          totalTrades: shareData.length,
          timeRange: RANGES.find((x) => x.id === range)?.label,
          account: accountName,
          symbol: currencySymbol,
          generatedAt: new Date().toISOString(),
          version: "2.0",
        },
      });
      const encoded = btoa(unescape(encodeURIComponent(dataString)));
      const url = `${window.location.origin}/view-trades?data=${encoded}`;
      setFullUrl(url);
      try {
        const res = await fetch(`https://tinyurl.com/api-create.php?url=${encodeURIComponent(url)}`);
        const short = await res.text();
        setShortUrl(short.startsWith("http") ? short : url);
      } catch {
        setShortUrl(url);
      }
      flash("success", "Share link ready");
    } catch (e) {
      console.error(e);
      flash("danger", "Could not make the link, try again");
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shortUrl || fullUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      flash("danger", "Could not copy. Select the link and copy it yourself.");
    }
  };

  const money = useMoney(currencySymbol);
  const sorted = useMemo(() => [...filtered].sort((a, b) => new Date(a.closeTime) - new Date(b.closeTime)), [filtered]);
  const best = sorted.length ? Math.max(...sorted.map((t) => Number(t.pnl) || 0)) : 0;
  const curve = useMemo(() => {
    let sum = 0;
    const pts = sorted.map((t) => (sum += Number(t.pnl) || 0));
    if (pts.length < 2) return null;
    const lo = Math.min(0, ...pts), hi = Math.max(0, ...pts);
    return pts.map((v, i) => `${i ? "L" : "M"}${((i / (pts.length - 1)) * 300).toFixed(1)} ${(80 - ((v - lo) / (hi - lo || 1)) * 76).toFixed(1)}`).join("");
  }, [sorted]);
  const link = shortUrl || fullUrl;
  const rangeLabel = RANGES.find((x) => x.id === range)?.label;
  const text = `My trades, ${rangeLabel.toLowerCase()}`;
  const nativeShare = async () => {
    try { await navigator.share?.({ title: text, url: link }); } catch {}
  };

  return (
    <div className={`st st-over jxs ${d.root}`}>
      <Toast toast={toast} />
      <header>
        <h1>Share your trades</h1>
        <p>Send a mentor or a friend a page with your results. They can look, but not change anything.</p>
      </header>

      <div className={d.split}>
        <section className={d.card} aria-label="Make a link">
          <div className={d.group}>
            <span>Trades from</span>
            <div className={d.seg} data-n="4" role="group" aria-label="Trades from">
              {RANGES.map((r) => <button key={r.id} type="button" aria-pressed={range === r.id} onClick={() => { setRange(r.id); setShortUrl(""); setFullUrl(""); }}>{r.label}</button>)}
            </div>
          </div>

          {!link ? (
            <div className={d.go}>
              <button type="button" className="st-btn st-btn--gold" onClick={generate} disabled={busy || !filtered.length}>{busy ? "Making the link…" : "Make a link"}</button>
              {!filtered.length && <p className={d.quiet}>There are no closed trades in this period. Pick a longer one.</p>}
            </div>
          ) : (
            <div className={d.go}>
              <div className={d.link}>
                <input readOnly value={link} aria-label="Your link" onFocus={(e) => e.target.select()} />
                <button type="button" className="st-btn st-btn--gold" onClick={copy}>{copied ? "Copied" : "Copy link"}</button>
              </div>
              <div className={d.acts}>
                <a className="st-link" href={link} target="_blank" rel="noopener noreferrer">Open it</a>
                {typeof navigator !== "undefined" && navigator.share && <button type="button" className="st-link" onClick={nativeShare}>Share</button>}
                <a className="st-link" href={`https://wa.me/?text=${encodeURIComponent(`${text}: ${link}`)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
                <a className="st-link" href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(link)}`} target="_blank" rel="noopener noreferrer">Post on X</a>
              </div>
            </div>
          )}

          <div className={d.group}>
            <p className={d.quiet}><b>Included:</b> your journal&apos;s name, and for each trade the symbol, side, size, prices, fees, setup, times, P&amp;L and whether you followed your plan.</p>
            <p className={d.quiet}><b>Left out:</b> your name, email, notes and screenshots.</p>
            <p className={d.quiet}>Anyone with the link can open it, and it cannot be taken back. The trades are stored in the link, which tinyurl.com shortens. New trades need a new link.</p>
          </div>
        </section>

        <section className={d.card} aria-label="What they see">
          <div>
            <h2 className={d.title}>{accountName}</h2>
            <p className={d.quiet}>What they will see, {rangeLabel.toLowerCase()}</p>
          </div>
          <dl className={`${d.stats} st-num`}>
            <div data-tone={stats.net > 0 ? "win" : stats.net < 0 ? "loss" : "none"}><dt>Net P&amp;L</dt><dd>{money.short(stats.net, true)}</dd></div>
            <div data-tone="gold"><dt>Win rate</dt><dd>{stats.total ? `${Math.round(stats.winRate)}%` : "–"}</dd></div>
            <div data-tone="plan"><dt>Trades</dt><dd>{stats.total}</dd></div>
            <div data-tone="win"><dt>Best trade</dt><dd>{sorted.length ? money.short(best, true) : "–"}</dd></div>
          </dl>
          {curve && <svg className={d.curve} data-down={stats.net < 0 || undefined} viewBox="0 0 300 84" preserveAspectRatio="none" role="img" aria-label="Running P&L over this period"><path d={curve} /></svg>}
          {sorted.length > 0 && (
            <ul className={d.list}>
              {sorted.slice(-4).reverse().map((t, i) => (
                <li key={t._id || i}><span>{t.symbol} <small>{String(t.direction).toLowerCase() === "long" ? "Long" : "Short"}</small></span><b className={`st-num ${tone(Number(t.pnl))}`}>{money.full(t.pnl, true)}</b></li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
