"use client";

/* Overview: the dashboard home. The headline says how the period went; the
   first tab says what to change and lets you add a trade; the other tabs go
   deeper. Shows a seeded sample journal until the user has real trades. */

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { ChevronLeft, ChevronRight, ChevronsUpDown } from "lucide-react";
import { convertTrade } from "@/utils/fx";
import { ruleBreakdown, ruleStatusOf } from "@/utils/tradeRules";
import {
  RANGES, sliceRange, summary, equity, bySymbol, bySide, byWeekday, bySession, daily, insights, tradeTime,
} from "./analytics";
import { buildSampleTrades } from "./sampleTrades";
import { dayMonth, tone, toneId, useMoney } from "./overviewParts";
import { Balance, Facts, Insights, Recent, Results, Today } from "./OverviewSummary";
import { Candles } from "@/components/ui/FullPageLoader";
import u from "./OverviewSummary.module.css";
import o from "./Overview.module.css";

/* the deeper charts are large, so they load when their tab opens */
const OverviewPanel = dynamic(() => import("@/components/revampV2/OverviewPanel"), {
  ssr: false,
  loading: () => <div className="jx-panel__wait"><Candles /></div>,
});

/* ---------------- breakdowns ---------------- */
function WeekdayCard({ days: all, money }) {
  // weekends only when something was traded on them
  const days = all.filter((d) => d.count > 0 || (d.key !== 0 && d.key !== 6));
  const maxAbs = Math.max(1, ...days.map((d) => Math.abs(d.net)));
  const best = days.reduce((b, d) => (d.net > (b?.net ?? 0) ? d : b), null);
  const worst = days.reduce((w, d) => (d.net < (w?.net ?? 0) ? d : w), null);
  return (
    <section className={o.card} aria-labelledby="wd-title">
      <div className={o.cardHead}>
        <div>
          <h2 id="wd-title" className={o.cardTitle}>By weekday</h2>
          <p className={o.cardSub}>Net P&amp;L per day</p>
        </div>
      </div>
      <div className={o.cols} role="list" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
        {days.map((d) => (
          <div key={d.key} className={o.col} role="listitem" aria-label={`${d.label}: ${money.full(d.net, true)}, ${d.count} trades`}>
            <div className={o.colBarArea}>
              <div className={o.half}>
                {d.net > 0 && <span className={o.colBar} style={{ height: `${(d.net / maxAbs) * 100}%`, background: "var(--green)" }} />}
                {d.net > 0 && <em className={o.colVal} style={{ bottom: `calc(${(d.net / maxAbs) * 100}% + 4px)` }}>{money.short(d.net, true)}</em>}
              </div>
              <div className={o.half}>
                {d.net < 0 && <span className={o.colBar} style={{ height: `${(-d.net / maxAbs) * 100}%`, background: "var(--red)" }} />}
                {d.net < 0 && <em className={o.colVal} style={{ top: `calc(${(-d.net / maxAbs) * 100}% + 4px)` }}>{money.short(d.net, true)}</em>}
              </div>
            </div>
            <small>{d.label}</small>
          </div>
        ))}
      </div>
      {(best || worst) && (
        <p className={o.cardFoot}>
          {best && <>Best: <b>{best.label}</b> {money.short(best.net, true)}</>}
          {best && worst && " · "}
          {worst && <>Weakest: <b>{worst.label}</b> {money.short(worst.net, true)}</>}
        </p>
      )}
    </section>
  );
}

function SplitCard({ title, sub, rows, money, id }) {
  return (
    <section className={o.card} aria-labelledby={id}>
      <div className={o.cardHead}>
        <div>
          <h2 id={id} className={o.cardTitle}>{title}</h2>
          <p className={o.cardSub}>{sub}</p>
        </div>
      </div>
      {rows.length ? (() => {
        const maxAbs = Math.max(1, ...rows.map((r) => Math.abs(r.net)));
        return (
          <div className={o.bars}>
            {rows.map((r) => {
              const w = (Math.abs(r.net) / maxAbs) * 50;
              return (
                <div key={r.key} className={o.barRow}>
                  <span className={o.lbl}>{r.key}<small>{r.count} trades · {Math.round(r.winRate)}%</small></span>
                  <span className={o.track} aria-hidden="true">
                    <span style={r.net >= 0 ? { left: "50%", width: `${w}%`, background: "var(--green)" } : { right: "50%", width: `${w}%`, background: "var(--red)" }} />
                  </span>
                  <span className={`${o.val} ${tone(r.net)}`}>{money.short(r.net, true)}</span>
                </div>
              );
            })}
          </div>
        );
      })() : <p className={o.empty}>No trades in this period.</p>}
    </section>
  );
}

/* ---------------- rule discipline (Risk & behaviour) ---------------- */
const RULE_TONES = [
  { key: "yes", label: "Followed", hint: "every rule", color: "var(--green)" },
  { key: "partial", label: "Partial", hint: "some rules", color: "var(--amber)" },
  { key: "no", label: "Broken", hint: "no rules", color: "var(--red)" },
];
function RulesCard({ trades, money, onSetup }) {
  const groups = RULE_TONES.map((g) => {
    const list = trades.filter((t) => ruleStatusOf(t) === g.key);
    const net = list.reduce((a, t) => a + (Number(t.pnl) || 0), 0);
    return { ...g, n: list.length, net, avg: list.length ? net / list.length : 0 };
  });
  const tracked = groups.reduce((a, g) => a + g.n, 0);
  const rules = ruleBreakdown(trades).filter((r) => r.total >= 1).slice(0, 4);
  const pct = tracked ? Math.round((groups[0].n / tracked) * 100) : 0;

  return (
    <section className={o.card} aria-labelledby="rules-title">
      <div className={o.cardHead}>
        <div>
          <h2 id="rules-title" className={o.cardTitle}>Rule discipline</h2>
          <p className={o.cardSub}>How often you trade by your own rules, and what it pays</p>
        </div>
        {tracked > 0 && (
          <div className={o.ruleScore}>
            <b>{pct}%</b>
            <small>fully followed</small>
          </div>
        )}
      </div>

      {tracked === 0 ? (
        <div className={o.ruleEmpty}>
          <p>Set up your trading rules, then tick them on every trade. You&apos;ll see which ones you break and what they cost you.</p>
          {onSetup && <button type="button" className="st-btn st-btn--sm" onClick={onSetup}>Set up trading rules</button>}
        </div>
      ) : (
        <>
          <div className={o.ruleStack} role="img" aria-label={groups.map((g) => `${g.label} ${g.n} trades`).join(", ")}>
            {groups.map((g) => g.n > 0 && <span key={g.key} style={{ width: `${(g.n / tracked) * 100}%`, background: g.color }} />)}
          </div>
          <div className={o.ruleTiles}>
            {groups.map((g) => (
              <div key={g.key} className={o.ruleTile} data-tone={{ partial: "gold", no: "loss" }[g.key] || "win"}>
                <span className={o.ruleLbl}><i style={{ background: g.color }} aria-hidden="true" />{g.label}<small>{g.hint}</small></span>
                <b>{g.n} <small>{g.n === 1 ? "trade" : "trades"} · {Math.round((g.n / tracked) * 100)}%</small></b>
                <span className={`${o.ruleAvg} ${g.n ? tone(g.avg) : ""}`}>{g.n ? `${money.short(g.avg, true)} avg` : "—"}</span>
              </div>
            ))}
          </div>

          {rules.length > 0 && (
            <div className={o.ruleList}>
              <h3>Rules you break most</h3>
              <ul>
                {rules.map((r) => (
                  <li key={r.key}>
                    <div className={o.ruleRow}>
                      <span className={o.ruleText}>{r.text}</span>
                      <span className={o.ruleRate}>{Math.round(r.breakRate * 100)}% skipped</span>
                    </div>
                    <span className={o.ruleTrack} aria-hidden="true"><i style={{ width: `${r.breakRate * 100}%` }} /></span>
                    <small className={o.ruleMeta}>
                      Skipped on {r.broken} of {r.total} trades
                      {r.avgBroken != null && r.avgKept != null && <> · avg <b className={tone(r.avgBroken)}>{money.short(r.avgBroken, true)}</b> when skipped vs <b className={tone(r.avgKept)}>{money.short(r.avgKept, true)}</b> when kept</>}
                    </small>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  );
}

/* ---------------- calendar ---------------- */
function CalendarCard({ trades, money }) {
  const days = useMemo(() => daily(trades), [trades]);
  const lastTs = trades.length ? tradeTime(trades[trades.length - 1]) : Date.now();
  const [month, setMonth] = useState(() => { const d = new Date(lastTs); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const first = trades.length ? new Date(tradeTime(trades[0])) : new Date();
  const minMonth = new Date(first.getFullYear(), first.getMonth(), 1);
  const maxMonth = new Date(new Date(Math.max(lastTs, Date.now())).getFullYear(), new Date(Math.max(lastTs, Date.now())).getMonth(), 1);

  const y = month.getFullYear();
  const m = month.getMonth();
  const lead = (new Date(y, m, 1).getDay() + 6) % 7; // Monday first
  const count = new Date(y, m + 1, 0).getDate();
  const todayKey = (() => { const t = new Date(); return `${t.getFullYear()}-${t.getMonth()}-${t.getDate()}`; })();
  let monthNet = 0;
  const cells = [...Array(lead)].map((_, i) => ({ empty: true, k: `e${i}` }));
  const traded = [];
  for (let d = 1; d <= count; d++) {
    const key = `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const v = days[key];
    if (v) { monthNet += v.net; traded.push({ d, ...v }); }
    cells.push({ d, v, k: key, today: `${y}-${m}-${d}` === todayKey });
  }
  while (cells.length % 7) cells.push({ empty: true, k: `t${cells.length}` });
  // weekly totals (one per calendar row)
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) {
    const row = cells.slice(i, i + 7).filter((c) => c.v);
    weeks.push({ net: row.reduce((a, c) => a + c.v.net, 0), n: row.reduce((a, c) => a + c.v.count, 0) });
  }
  const green = traded.filter((t) => t.net > 0).length;
  const red = traded.filter((t) => t.net < 0).length;
  const best = traded.reduce((b, t) => (!b || t.net > b.net ? t : b), null);
  const worst = traded.reduce((w, t) => (!w || t.net < w.net ? t : w), null);
  const tradesN = traded.reduce((a, t) => a + t.count, 0);
  const dayName = (d) => new Date(y, m, d).toLocaleDateString(undefined, { weekday: "short", day: "numeric" });
  const mStats = [
    { l: "Month P&L", v: money.short(monthNet, true), c: tone(monthNet), s: `${tradesN} trade${tradesN === 1 ? "" : "s"}` },
    { l: "Green days", t: "gold", v: `${green} / ${traded.length || 0}`, s: traded.length ? `${Math.round((green / traded.length) * 100)}% of trading days` : "No trading days" },
    { l: "Avg per day", v: traded.length ? money.short(monthNet / traded.length, true) : "—", c: tone(monthNet), s: `${red} red day${red === 1 ? "" : "s"}` },
    { l: "Best day", v: best && best.net > 0 ? money.short(best.net, true) : "—", c: best && best.net > 0 ? "up" : "", s: best && best.net > 0 ? dayName(best.d) : "No green day yet" },
    { l: "Worst day", v: worst && worst.net < 0 ? money.short(worst.net, true) : "—", c: worst && worst.net < 0 ? "down" : "", s: worst && worst.net < 0 ? dayName(worst.d) : "No red day" },
  ];

  return (
    <section className={o.card} aria-labelledby="cal-title">
      <div className={o.cardHead}>
        <div>
          <h2 id="cal-title" className={o.cardTitle}>{month.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</h2>
          <p className={o.cardSub}>Month P&amp;L <b className={tone(monthNet)}>{money.full(monthNet, true)}</b></p>
        </div>
        <div className={o.calHead}>
          <button type="button" className={o.iconBtn} aria-label="Previous month" disabled={month <= minMonth} onClick={() => setMonth(new Date(y, m - 1, 1))}><ChevronLeft size={15} /></button>
          <button type="button" className={o.iconBtn} aria-label="Next month" disabled={month >= maxMonth} onClick={() => setMonth(new Date(y, m + 1, 1))}><ChevronRight size={15} /></button>
        </div>
      </div>
      <div className={o.calStats}>
        {mStats.map((x) => (
          <div key={x.l} className={o.calStat} data-tone={x.c === "up" ? "win" : x.c === "down" ? "loss" : x.t || "none"}>
            <span>{x.l}</span>
            <b className={x.c}>{x.v}</b>
            <small>{x.s}</small>
          </div>
        ))}
      </div>
      <div className={`${o.cal} ${o.calWeeks}`}>
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <div key={d} className={o.calDow} aria-hidden="true">{d}</div>)}
        <div className={`${o.calDow} ${o.weekHead}`} aria-hidden="true">Week</div>
        {cells.flatMap((c, ci) => {
          const out = [c.empty ? <div key={c.k} className={o.day} data-empty="true" aria-hidden="true" /> : (
          <div key={c.k} className={o.day} data-tone={c.v ? toneId(c.v.net) : undefined} data-today={c.today || undefined} role="img"
            aria-label={c.v ? `${c.d}: ${money.full(c.v.net, true)}, ${c.v.count} trades` : `${c.d}: no trades`}>
            <span aria-hidden="true">{c.d}</span>
            {c.v && <><b className={tone(c.v.net)} aria-hidden="true"><span>{money.short(c.v.net, true)}</span><span>{tiny(c.v.net)}</span></b><i aria-hidden="true">{c.v.count} trade{c.v.count === 1 ? "" : "s"}</i></>}
          </div>
          )];
          if (ci % 7 === 6) {
            const w = weeks[(ci - 6) / 7];
            const i = (ci - 6) / 7;
            out.push(
              <div key={`w${i}`} className={o.week} data-tone={w.n ? toneId(w.net) : undefined} role="img" aria-label={`Week ${i + 1}: ${w.n ? money.full(w.net, true) : "no trades"}`}>
                <span aria-hidden="true">Week {i + 1}</span>
                <b className={w.n ? tone(w.net) : undefined} aria-hidden="true">{w.n ? money.short(w.net, true) : "—"}</b>
                <i aria-hidden="true">{w.n ? `${w.n} trade${w.n === 1 ? "" : "s"}` : "No trades"}</i>
              </div>,
            );
          }
          return out;
        })}
      </div>
    </section>
  );
}

/* ---------------- month by month (last 12 months) ---------------- */
function MonthsCard({ trades, money }) {
  const now = new Date();
  const list = [...Array(12)].map((_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 11 + i, 1);
    return { key: `${d.getFullYear()}-${d.getMonth()}`, label: d.toLocaleDateString(undefined, { month: "short" }), long: d.toLocaleDateString(undefined, { month: "long", year: "numeric" }), net: 0, n: 0 };
  });
  const idx = Object.fromEntries(list.map((x, i) => [x.key, i]));
  trades.forEach((t) => {
    const d = new Date(tradeTime(t));
    const i = idx[`${d.getFullYear()}-${d.getMonth()}`];
    if (i != null) { list[i].net += Number(t.pnl) || 0; list[i].n += 1; }
  });
  const active = list.filter((x) => x.n);
  const maxAbs = Math.max(1, ...list.map((x) => Math.abs(x.net)));
  const best = active.reduce((b, x) => (!b || x.net > b.net ? x : b), null);
  const worst = active.reduce((w, x) => (!w || x.net < w.net ? x : w), null);
  const pos = active.filter((x) => x.net > 0).length;
  return (
    <section className={o.card} aria-labelledby="mon-title">
      <div className={o.cardHead}>
        <div>
          <h2 id="mon-title" className={o.cardTitle}>Month by month</h2>
          <p className={o.cardSub}>{active.length ? `${pos} of ${active.length} traded months profitable` : "Last 12 months"}</p>
        </div>
      </div>
      <div className={o.cols} role="list" style={{ gridTemplateColumns: "repeat(12, minmax(0, 1fr))" }}>
        {list.map((x) => (
          <div key={x.key} className={o.col} role="listitem" aria-label={`${x.long}: ${x.n ? money.full(x.net, true) : "no trades"}`} title={`${x.long}: ${x.n ? money.full(x.net, true) : "no trades"}`}>
            <div className={o.colBarArea}>
              <div className={o.half}>{x.net > 0 && <span className={o.colBar} style={{ height: `${(x.net / maxAbs) * 100}%`, background: "var(--green)" }} />}</div>
              <div className={o.half}>{x.net < 0 && <span className={o.colBar} style={{ height: `${(-x.net / maxAbs) * 100}%`, background: "var(--red)" }} />}</div>
            </div>
            <small>{x.label}</small>
          </div>
        ))}
      </div>
      {(best || worst) && (
        <p className={o.cardFoot}>
          {best && best.net > 0 && <>Best: <b>{best.long}</b> {money.short(best.net, true)}</>}
          {best && best.net > 0 && worst && worst.net < 0 && " · "}
          {worst && worst.net < 0 && <>Weakest: <b>{worst.long}</b> {money.short(worst.net, true)}</>}
        </p>
      )}
    </section>
  );
}

// phone calendar: seven narrow columns, so the colour carries the sign
const tiny = (v) => { const a = Math.abs(v); return a >= 1000 ? `${(a / 1000).toFixed(a >= 1e4 ? 0 : 1)}k` : String(Math.round(a)); };

const mix = (name, a) => `color-mix(in srgb, var(${name}) ${Math.round(a * 100)}%, transparent)`;

/* ---------------- activity heatmap (last 26 weeks, GitHub style) ---------------- */
function HeatmapCard({ trades, money }) {
  const [metric, setMetric] = useState("pnl");
  const days = useMemo(() => daily(trades), [trades]);
  const WEEKS = 26;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const endMon = new Date(today); endMon.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  const start = new Date(endMon); start.setDate(endMon.getDate() - (WEEKS - 1) * 7);
  const keyOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const cols = [];
  let maxAbs = 1, maxN = 1, active = 0, green = 0;
  for (let w = 0; w < WEEKS; w++) {
    const col = [];
    for (let r = 0; r < 7; r++) {
      const d = new Date(start); d.setDate(start.getDate() + w * 7 + r);
      const v = d > today ? null : days[keyOf(d)] || { net: 0, count: 0 };
      if (v && v.count) { maxAbs = Math.max(maxAbs, Math.abs(v.net)); maxN = Math.max(maxN, v.count); active++; if (v.net > 0) green++; }
      col.push({ d, v });
    }
    cols.push(col);
  }
  const months = cols.map((c, i) => (i === 0 || c[0].d.getMonth() !== cols[i - 1][0].d.getMonth() ? c[0].d.toLocaleDateString(undefined, { month: "short" }) : ""));
  const shade = (v) => {
    if (!v || !v.count) return undefined;
    if (metric === "count") return mix("--ink", 0.2 + (v.count / maxN) * 0.65);
    return mix(v.net >= 0 ? "--up-mark" : "--down-mark", 0.28 + (Math.abs(v.net) / maxAbs) * 0.72);
  };
  return (
    <section className={o.card} aria-labelledby="hm-title">
      <div className={o.cardHead}>
        <div>
          <h2 id="hm-title" className={o.cardTitle}>Activity heatmap</h2>
          <p className={o.cardSub}>Last 26 weeks · {active} trading days · {green} green</p>
        </div>
        <div className={o.seg} role="group" aria-label="Heatmap metric">
          <button type="button" aria-pressed={metric === "pnl"} onClick={() => setMetric("pnl")}>P&amp;L</button>
          <button type="button" aria-pressed={metric === "count"} onClick={() => setMetric("count")}>Trades</button>
        </div>
      </div>
      <div className={o.hmScroll} tabIndex={0} role="group" aria-label="Activity by day, scrolls sideways">
        <div className={o.hm} style={{ gridTemplateColumns: `28px repeat(${WEEKS}, minmax(11px, 1fr))` }}>
          <div className={o.hmRows} aria-hidden="true">
            <span />{["Mon", "", "Wed", "", "Fri", "", "Sun"].map((d, i) => <span key={i}>{d}</span>)}
          </div>
          {cols.map((col, w) => (
            <div key={w} className={o.hmCol}>
              <span className={o.hmMonth} aria-hidden="true">{months[w]}</span>
              {col.map(({ d, v }) => {
                const label = `${d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}: ${v && v.count ? `${money.full(v.net, true)}, ${v.count} trade${v.count === 1 ? "" : "s"}` : "no trades"}`;
                return <span key={d.getTime()} className={o.hmCell} data-future={!v || undefined} style={{ background: shade(v) }} title={v ? label : undefined} role={v ? "img" : undefined} aria-label={v ? label : undefined} />;
              })}
            </div>
          ))}
        </div>
      </div>
      <div className={o.hmLegend} aria-hidden="true">
        <span>Less</span>
        {[0.25, 0.45, 0.65, 0.9].map((a) => <i key={a} style={{ background: mix(metric === "count" ? "--ink" : "--up-mark", a) }} />)}
        <span>More</span>
        {metric === "pnl" && <><span className={o.hmGap} /><i style={{ background: mix("--down-mark", 0.8) }} /><span>Losing day</span></>}
      </div>
    </section>
  );
}

function EmptyRange({ sorted, onAll }) {
  return (
    <section className={o.card}>
      <p className={o.empty}>
        No trades in this period.{" "}
        {sorted.length ? <button type="button" className="st-link" onClick={onAll}>Show all time</button> : null}
      </p>
    </section>
  );
}

/* ---------------- tabs ---------------- */
const TABS = [
  { id: "summary", label: "Summary" },
  { id: "performance", label: "Performance" },
  { id: "breakdown", label: "Breakdown" },
  { id: "risk", label: "Risk & behaviour" },
  { id: "goals", label: "Goals" },
  { id: "calendar", label: "Calendar" },
];
/* which original analytics sections each tab shows */
const LEGACY = {
  performance: { only: ["analytics"], strip: true },
  breakdown: { only: ["timeframe", "edge"], strip: false },
  risk: { only: ["drawdown", "payoff", "holdtime", "revenge", "pace"], strip: false },
  goals: { only: ["capital", "streaks"], strip: false },
};
const RANGED = ["summary", "breakdown"];

/* ---------------- headline ---------------- */
function Headline({ sum, prev, range, current, previous, sample, money }) {
  const days = RANGES.find((r) => r.id === range)?.days;
  const last = current.length ? tradeTime(current[current.length - 1]) : null;
  // an idle journal shows its last active stretch, so say which one it is
  const old = days && last && last < Date.now() - days * 864e5;
  const when = !days ? (sample ? "in all" : "since you started") : old ? `in the ${days} days to ${dayMonth(last)}` : `in the last ${days} days`;
  const who = sample ? "This sample trader" : "You";
  if (!current.length) return <><h1>No trades {days ? when : "yet"}</h1><p>Pick a longer period, or add a trade below.</p></>;
  const diff = sum.net - prev.net;
  return (
    <>
      <h1>
        {sum.net === 0 ? `${who} broke even ` : <>{who} {sum.net > 0 ? "made" : "lost"} <span className={`st-num ${tone(sum.net)}`}>{money.full(Math.abs(sum.net))}</span> </>}
        {when}
      </h1>
      <p>
        {sum.count} trade{sum.count === 1 ? "" : "s"}
        {previous.length > 0 && Math.abs(diff) >= 0.01 && <>, <b className="st-num">{money.full(Math.abs(diff))}</b> {diff > 0 ? "better" : "worse"} than the {days} days before</>}.
      </p>
    </>
  );
}

/* ---------------- main ---------------- */
export default function Overview({
  trades: tradesProp = [],
  usingDummy = false,
  currencySymbol = "$",
  journalSymbol = currencySymbol,
  fxRate = 1,
  userName,
  accountId,
  accountName,
  startingBalance = 0,
  onSwitchJournal,
  onLogTrade,
  onTradeLogged,
  onLimit,
  onNoJournal,
  onOpenTrade,
  onImport,
  onOpenRules,
  onViewTrades,
  banner = null,
  badge = null,
}) {
  const [range, setRange] = useState("30D");
  const [tab, setTabState] = useState("summary"); // the user's last pick is restored below
  useEffect(() => {
    try { const v = localStorage.getItem("jx-overview-tab"); if (TABS.some((x) => x.id === v)) setTabState(v); } catch {}
  }, []);
  const setTab = (v) => { setTabState(v); try { localStorage.setItem("jx-overview-tab", v); } catch {} };
  const tabRefs = useRef({});
  // keep the selected tab fully visible in the sideways-scrolling row (phones)
  useEffect(() => {
    const el = tabRefs.current[tab];
    const row = el?.parentElement;
    if (!el || !row || row.scrollWidth <= row.clientWidth) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const left = row.scrollLeft + (el.getBoundingClientRect().left - row.getBoundingClientRect().left) - (row.clientWidth - el.offsetWidth) / 2;
    row.scrollTo({ left: Math.max(0, left), behavior: reduce ? "auto" : "smooth" });
  }, [tab]);
  const onTabKey = (e) => {
    const i = TABS.findIndex((x) => x.id === tab);
    const n = { ArrowRight: (i + 1) % TABS.length, ArrowLeft: (i - 1 + TABS.length) % TABS.length, Home: 0, End: TABS.length - 1 }[e.key];
    if (n == null) return;
    e.preventDefault();
    setTab(TABS[n].id);
    tabRefs.current[TABS[n].id]?.focus();
  };
  const money = useMoney(currencySymbol);

  // sample journal until real trades exist; everything converts to the display currency
  const sample = useMemo(() => (usingDummy ? buildSampleTrades() : null), [usingDummy]);
  const all = useMemo(() => {
    const src = sample || tradesProp;
    return fxRate === 1 ? src : src.map((t) => convertTrade(t, fxRate));
  }, [sample, tradesProp, fxRate]);
  const startBal = (usingDummy ? 25000 : Number(startingBalance) || 0) * fxRate;
  const sorted = useMemo(() => [...all].filter((t) => !Number.isNaN(tradeTime(t))).sort((a, b) => tradeTime(a) - tradeTime(b)), [all]);

  // only two tabs follow the period buttons; the rest always cover everything
  const ranged = RANGED.includes(tab);
  const shown = ranged ? range : "ALL";
  const { current, previous } = useMemo(() => sliceRange(sorted, shown), [sorted, shown]);

  // balance before the window = start + everything earlier
  const before = useMemo(() => {
    if (!current.length) return startBal;
    const t0 = tradeTime(current[0]);
    return startBal + sorted.filter((t) => tradeTime(t) < t0).reduce((a, t) => a + (Number(t.pnl) || 0), 0);
  }, [sorted, current, startBal]);

  const sum = useMemo(() => summary(current), [current]);
  const prev = useMemo(() => summary(previous), [previous]);
  const eq = useMemo(() => equity(current, before), [current, before]);
  // too few trades in the period to compare: look at everything instead
  const basis = current.length >= 6 ? current : sorted;
  const ins = useMemo(() => insights(basis, money.full), [basis, money]);
  const showAll = () => setRange("ALL");

  return (
    <div className={`st st-over ${o.root}`}>
      <div className={o.phoneBar}>
        {onSwitchJournal && (
          <button type="button" className={o.journal} onClick={onSwitchJournal} aria-label={`Journal: ${accountName || "Select journal"}. Switch journal`}>
            <span>{accountName || "Select journal"}</span><ChevronsUpDown size={17} aria-hidden="true" />
          </button>
        )}
        {badge}
      </div>
      <header className={o.top}>
        <div><Headline sum={sum} prev={prev} range={shown} current={current} previous={previous} sample={usingDummy} money={money} /></div>
        {ranged && (
          <div className={o.seg} role="group" aria-label="Period">
            {RANGES.map((r) => <button key={r.id} type="button" aria-pressed={range === r.id} onClick={() => setRange(r.id)}>{r.label}</button>)}
          </div>
        )}
      </header>

      {usingDummy && (
        <p className={o.notice}>
          <span><b>Sample journal.</b> These are not your trades. Add your first one and this page switches to your own numbers.</span>
          {onImport && <button type="button" className="st-link" onClick={onImport}>Import my trades</button>}
        </p>
      )}
      {banner}

      <div className={o.tabs} role="tablist" aria-label="Overview sections" onKeyDown={onTabKey}>
        {TABS.map((x) => (
          <button
            key={x.id}
            ref={(el) => { tabRefs.current[x.id] = el; }}
            type="button"
            role="tab"
            id={`ov-tab-${x.id}`}
            aria-selected={tab === x.id}
            aria-controls="ov-panel"
            tabIndex={tab === x.id ? 0 : -1}
            onClick={() => setTab(x.id)}
          >
            {x.label}
          </button>
        ))}
      </div>

      <div id="ov-panel" role="tabpanel" aria-labelledby={`ov-tab-${tab}`} className={o.panel}>
        {tab === "summary" && (
          <>
            {current.length > 0 ? (
              <>
                <Facts sum={sum} eq={eq} money={money} />
                <div className={u.charts}>
                  <Balance eq={eq} start={before} money={money} />
                  <Results trades={current} money={money} />
                </div>
              </>
            ) : <EmptyRange sorted={sorted} onAll={showAll} />}
            <div className={u.cols}>
              <div>
                <Insights items={ins} trades={basis} money={money} from={basis === current && range !== "ALL" ? "this period" : "all your trades"} onOpen={onOpenTrade} />
                {current.length > 0 && <Recent trades={current} money={money} onOpen={onOpenTrade} onAll={onViewTrades} />}
              </div>
              <div>
                <Today trades={sorted} sample={usingDummy} accountId={accountId} symbol={journalSymbol} money={money} onSaved={onTradeLogged} onLimit={onLimit} onNoJournal={onNoJournal} onFull={onLogTrade} />
              </div>
            </div>
          </>
        )}

        {tab === "breakdown" && (current.length ? (
          <div className={o.grid2even}>
            <SplitCard id="sym-title" title="By symbol" sub="Where the money comes from" rows={bySymbol(current).slice(0, 6)} money={money} />
            <WeekdayCard days={byWeekday(current)} money={money} />
            <SplitCard id="side-title" title="Long and short" sub="Which side pays" rows={bySide(current)} money={money} />
            <SplitCard id="ses-title" title="By session" sub="Market hours in UTC" rows={bySession(current)} money={money} />
          </div>
        ) : <EmptyRange sorted={sorted} onAll={showAll} />)}

        {tab === "calendar" && (
          <>
            <CalendarCard trades={sorted} money={money} />
            <div className={o.grid2}>
              <HeatmapCard trades={sorted} money={money} />
              <MonthsCard trades={sorted} money={money} />
            </div>
          </>
        )}

        {tab === "risk" && <RulesCard trades={sorted} money={money} onSetup={onOpenRules} />}

        {/* capital growth, timeframes, payoff, drawdown, hold time, streaks */}
        {LEGACY[tab] && (
          <div className={o.legacy} data-tab={tab}>
            <OverviewPanel
              key={tab}
              only={LEGACY[tab].only}
              showStrip={LEGACY[tab].strip}
              trades={sample || tradesProp}
              fxRate={fxRate}
              currencySymbol={currencySymbol}
              userName={userName}
              usingDummy={usingDummy}
              startingBalance={usingDummy ? 25000 : startingBalance}
              onLogTrade={onLogTrade}
              onImport={onImport}
            />
          </div>
        )}
      </div>
    </div>
  );
}
