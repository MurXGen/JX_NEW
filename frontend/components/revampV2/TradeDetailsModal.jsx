"use client";

/* One closed (or running) trade: the result, what it says next to your other
   trades, then every value you logged. Only real prices: the "price now" part
   shows only when there is a live feed for the symbol. */

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Check, ChevronLeft, ChevronRight, ImagePlus, X } from "lucide-react";
import Window from "@/components/app/Window";
import { clock, entryOf, exitOf, heldOf, imagesOf, mistakesOf, nameOf, setupOf, shortDate } from "@/components/app/TradeRows";
import { tone, useMoney } from "@/components/app/overviewParts";
import v from "@/components/app/TradeWindows.module.css";
import TradeChartMarker from "./TradeChartMarker";
import { getLivePrice, hasLiveCandles } from "@/utils/livePrice";
import { getFromIndexedDB } from "@/utils/indexedDB";
import { lockedChartTradeIds } from "@/utils/planRestrictions";
import { ruleStatusOf } from "@/utils/tradeRules";

const num = (x, d = 2) => Number(x).toLocaleString(undefined, { maximumFractionDigits: d });
/* small prices (SHIB, forex) need more decimals than big ones */
const price = (x) => {
  const a = Math.abs(Number(x) || 0);
  return num(x, a >= 100 || !a ? 2 : a >= 1 ? 4 : a >= 0.01 ? 5 : a >= 0.0001 ? 6 : a >= 0.000001 ? 8 : 10);
};
const at = (x) => `${shortDate(x)}, ${clock(x)}`;
const nth = (n) => `${n}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || "th"}`;
const avg = (l) => l.reduce((s, t) => s + (Number(t.pnl) || 0), 0) / l.length;

/* a short list of values; empty ones are left out */
function Facts({ title, rows }) {
  const has = rows.filter(([, x]) => x);
  if (!has.length) return null;
  return (
    <section>
      <h3>{title}</h3>
      <dl className={`${v.facts} st-num`}>{has.map(([k, x]) => <div key={k}><dt>{k}</dt><dd>{x}</dd></div>)}</dl>
    </section>
  );
}

/* all: this journal's closed trades. list: the ones in view, to step through.
   native: the trade in the journal's own currency (for the chart). */
export default function TradeDetailsModal({ open, trade, all = [], list = [], native, converted, currencySymbol = "$", onClose, onEdit, onDelete, onImageClick, onStep }) {
  const money = useMoney(currencySymbol);
  const [userData, setUserData] = useState(null);
  const [live, setLive] = useState(null);
  const t = trade || {};
  const running = t.tradeStatus === "running";

  useEffect(() => {
    if (open) getFromIndexedDB("user-data").then(setUserData, () => {});
  }, [open]);

  useEffect(() => {
    setLive(null);
    if (!open || !trade || converted) return undefined;
    let stopped = false;
    const load = async () => {
      const p = await getLivePrice(trade.symbol || trade.ticker);
      if (!stopped && p) setLive({ price: p, at: new Date() });
    };
    load();
    const id = setInterval(load, running ? 8000 : 30000);
    return () => { stopped = true; clearInterval(id); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, trade?._id, running, converted]);

  const long = String(t.direction).toLowerCase() === "long";
  const pnl = Number(t.pnl) || 0;
  const entry = Number(entryOf(t)) || 0;
  const exit = Number(exitOf(t)) || 0;
  const sl = Number(t.avgSLPrice ?? t.sls?.[0]?.price) || 0;
  const tp = Number(t.avgTPPrice ?? t.tps?.[0]?.price) || 0;
  const size = Number(t.totalQuantity) || 0;
  const fee = Number(t.feeAmount) || 0;
  const risk = Number(t.expectedLoss) || 0;
  const ret = entry && size ? (pnl / (entry * size)) * 100 : null;
  const setup = setupOf(t);
  const images = imagesOf(t);
  const rules = Array.isArray(t.ruleChecks) ? t.ruleChecks : [];
  const status = ruleStatusOf(t);
  const mistakes = mistakesOf(t);
  const note = String(t.learnings || t.notes || "").trim();
  const conf = Number(t.confidence) || 0;
  const asset = nameOf(t).split("/")[0];

  /* what this trade says next to the others */
  const lessons = useMemo(() => {
    if (!trade || running) return [];
    const out = [];
    const cash = (n) => money.short(Math.abs(n));
    if (risk > 0 && pnl < -risk * 1.05) out.push(`You lost ${cash(pnl)} on a trade planned to risk ${cash(risk)}.`);
    const broken = rules.filter((c) => !c.checked).length;
    if (status === "no" || status === "partial") {
      const others = all.filter((x) => x._id !== t._id && ["no", "partial"].includes(ruleStatusOf(x)));
      out.push(`You broke ${broken > 1 ? `${broken} of your rules` : broken ? "one of your rules" : "your plan"} here.${others.length ? ` The ${others.length} other trade${others.length === 1 ? "" : "s"} where you did average ${money.short(avg(others), true)}.` : ""}`);
    }
    const sorted = [...all].sort((a, b) => new Date(a.closeTime) - new Date(b.closeTime));
    const i = sorted.findIndex((x) => x._id === t._id);
    if (i >= 0 && pnl) {
      let run = 1;
      while (i - run >= 0 && (Number(sorted[i - run].pnl) || 0) * pnl > 0) run++;
      if (run >= 3) out.push(`This was your ${nth(run)} ${pnl > 0 ? "win" : "loss"} in a row.`);
    }
    const peers = setup ? all.filter((x) => x._id !== t._id && setupOf(x) === setup) : [];
    if (peers.length >= 3) out.push(`Your other ${peers.length} ${setup} trades average ${money.short(avg(peers), true)} and win ${Math.round((peers.filter((x) => Number(x.pnl) > 0).length / peers.length) * 100)}% of the time.`);
    return out.slice(0, 3);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trade, all, money]);

  const missing = running ? [] : [
    !setup && "setup", !note && "notes", !t.emotion && "how it felt", !status && "whether you followed your plan", t.tradeStatus !== "quick" && !sl && "a stop", !images.length && "a screenshot",
  ].filter(Boolean);

  // a price in another currency than the live feed would compare nonsense
  const now = live && entry && size && live.price / entry > 0.1 && live.price / entry < 10 ? (live.price - entry) * size * (long ? 1 : -1) : null;
  const diff = now === null ? 0 : now - (pnl + fee);

  const at0 = list.findIndex((x) => x._id === t._id);
  const step = (d) => list[at0 + d];
  const chart = hasLiveCandles(t.symbol || t.ticker) && (t.tvChart || t.source === "tradingview" || (entry > 0 && exit > 0));
  const chartLocked = lockedChartTradeIds(userData).has(t._id);

  return (
    <Window
      open={!!open && !!trade} onClose={onClose} size="lg" title={nameOf(t)}
      sub={[long ? "Long" : "Short", t.closeTime ? `closed ${at(t.closeTime)}` : "still open", heldOf(t) && `held ${heldOf(t)}`, t.source === "auto" && "imported"].filter(Boolean).join(", ")}
      head={onStep && at0 >= 0 && list.length > 1 && (
        <div className={v.steps}>
          <button type="button" aria-label="Trade above in the list" disabled={!step(-1)} onClick={() => onStep(step(-1))}><ChevronLeft size={22} aria-hidden="true" /></button>
          <button type="button" aria-label="Trade below in the list" disabled={!step(1)} onClick={() => onStep(step(1))}><ChevronRight size={22} aria-hidden="true" /></button>
        </div>
      )}
      foot={(
        <>
          <button type="button" className={`st-btn st-btn--sm ${v.bad}`} onClick={() => onDelete?.(t)}>Delete</button>
          <span className={v.gap} />
          <button type="button" className="st-btn st-btn--sm st-btn--gold" onClick={() => onEdit?.(t)}>Edit trade</button>
        </>
      )}
    >
      <div className={v.trade}>
        <div className={v.main}>
          <section className={v.result}>
            <p className="st-num">
              <b className={tone(pnl)}>{running ? "Still open" : money.full(pnl, true)}</b>
              {!running && <span>{[ret !== null && `${ret >= 0 ? "+" : "−"}${num(Math.abs(ret), 2)}%`, risk > 0 && `${pnl < 0 ? "−" : "+"}${num(Math.abs(pnl) / risk, 1)}R`].filter(Boolean).join(", ") || "after fees"}</span>}
            </p>
            {lessons.length > 0 && <ul>{lessons.map((x) => <li key={x}>{x}</li>)}</ul>}
          </section>

          {images.length > 0 && (
            <section>
              <h3>Screenshots</h3>
              <button type="button" className={v.shots} data-one={images.length === 1 || undefined} aria-label={`Open ${images.length} screenshot${images.length === 1 ? "" : "s"}`} onClick={() => onImageClick?.(t)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {images.map((img, i) => <img key={img.url} src={img.url} alt={`Screenshot ${i + 1}`} loading="lazy" decoding="async" />)}
              </button>
            </section>
          )}

          {chart && (
            <section>
              <h3>On the chart</h3>
              {chartLocked ? (
                <div className={v.locked}>
                  <p>You have used this month&apos;s 5 free chart logs. Pro shows every one.</p>
                  <Link href="/pricing" className="st-btn st-btn--sm">See Pro</Link>
                </div>
              ) : <TradeChartMarker trade={native || t} />}
            </section>
          )}

          {(note || t.voiceNote?.url) && (
            <section>
              <h3>Notes</h3>
              {note && <p className={v.note}>{note}</p>}
              {t.voiceNote?.url && (
                <>
                  {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
                  <audio controls src={t.voiceNote.url} />
                  {t.voiceNote.transcript && <p className={v.note}>{t.voiceNote.transcript}</p>}
                </>
              )}
            </section>
          )}

          {now !== null && (
            <section>
              <h3>{running ? "Right now" : "If you had held"}</h3>
              <p className="st-num">
                {asset} is at {price(live.price)} (live, {clock(live.at)}).{" "}
                {running
                  ? <>This position is <b className={tone(now)}>{money.full(now, true)}</b> before fees.</>
                  : Math.abs(diff) < 0.01 ? "Holding would have made no difference."
                    : <>Holding until now would have made <b className={tone(diff)}>{money.full(Math.abs(diff))} {diff > 0 ? "more" : "less"}</b>, before fees.</>}
              </p>
            </section>
          )}

          {missing.length > 0 && (
            <section className={v.missing}>
              <p>Not logged yet: {missing.length > 1 ? `${missing.slice(0, -1).join(", ")} and ${missing.at(-1)}` : missing[0]}.</p>
              <div>
                <button type="button" className="st-link" onClick={() => onEdit?.(t)}>Add details</button>
                {!images.length && <button type="button" className="st-link" onClick={() => onImageClick?.(t)}><ImagePlus size={18} aria-hidden="true" /> Add a screenshot</button>}
              </div>
            </section>
          )}
        </div>

        <aside className={v.side}>
          <Facts
            title="Trade"
            rows={[
              ["Entry", entry && price(entry)], ["Exit", exit && price(exit)],
              ["Size", t.sizeUnit === "usd" ? t.quantityUSD && money.full(t.quantityUSD) : size && `${num(size, 4)} ${asset}`],
              ["Position worth", t.sizeUnit !== "usd" && Number(t.quantityUSD) > 0 && money.full(t.quantityUSD)],
              ["Leverage", Number(t.leverage) > 1 && `${t.leverage}×`],
              ["Before fees", fee > 0 && money.full(pnl + fee, true)], ["Fees", fee > 0 && money.full(fee)],
              ["Opened", t.openTime && at(t.openTime)], ["Closed", t.closeTime && at(t.closeTime)],
            ]}
          />
          <Facts
            title="Plan"
            rows={[
              ["Stop loss", sl && price(sl)], ["Take profit", tp && price(tp)],
              ["Risk to reward", t.rr && (String(t.rr).includes(":") ? String(t.rr).replace(/\s*:\s*/, " : ") : `1 : ${num(t.rr, 1)}`)],
              ["Planned loss", risk > 0 && money.full(risk)], ["Planned profit", Number(t.expectedProfit) > 0 && money.full(t.expectedProfit)],
            ]}
          />
          <Facts
            title="Setup and mind"
            rows={[
              ["Setup", setup], ["Market", t.marketCondition], ["Timeframe", t.timeframe], ["Feeling", t.emotion],
              ["Confidence", conf > 0 && `${conf} of 5`], ["Mistakes", mistakes.join(", ")],
              ["Followed plan", !rules.length && { yes: "Yes", partial: "Partly", no: "No" }[status]],
            ]}
          />
          {rules.length > 0 && (
            <section>
              <h3>Rules, {rules.filter((c) => c.checked).length} of {rules.length} kept</h3>
              <ul className={v.rules}>
                {rules.map((c) => (
                  <li key={c.ruleId || c.text} data-on={c.checked || undefined}>
                    {c.checked ? <Check size={18} aria-hidden="true" /> : <X size={18} aria-hidden="true" />}
                    <span>{c.text}<span className="st-sr">{c.checked ? ", kept" : ", broken"}</span></span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </Window>
  );
}
