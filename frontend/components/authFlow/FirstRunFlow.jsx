/* The only onboarding a new user sees: set up a journal, log one trade, then
   the free week of Pro opens beside the numbers that trade makes. Covers the dashboard until it is finished or skipped. */

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight, Check, FileUp, ListChecks, NotebookPen } from "lucide-react";
import { createAccount, updateAccount } from "@/api/auth";
import { celebrate } from "@/components/app/celebrate";
import { symbolTone } from "@/components/app/overviewParts";
import { TRIAL_DAYS, daysText } from "@/components/app/planState";
import pay from "@/components/payments/Pay.module.css";
import { siteFonts } from "@/components/site/fonts";
import useModal from "@/components/site/useModal";
import { Seg } from "@/components/site/Field";
import { Plain, Say, Submit, Text, formCss as s, useSay } from "@/components/site/auth/parts";
import { Facts, JournalFields, JournalPreview, Page, cash, cleanNumber, symbolOf } from "./JournalParts";
import { saveToIndexedDB } from "@/utils/indexedDB";
import { quickLogTrade } from "./quickLogTrade";
import f from "./FirstRun.module.css";

const STEPS = [["journal", "Set up"], ["trade", "Log a trade"], ["insights", "7 days of Pro"]];
const TYPES = [["personal", "Personal account", "plan"], ["funded", "Funded account", "violet"], ["paper", "Paper trading", "peach"]];
const POPULAR = { INR: ["NIFTY", "BANKNIFTY", "XAUUSD", "BTCUSDT", "RELIANCE"], USDT: ["BTCUSDT", "ETHUSDT", "SOLUSDT", "XAUUSD", "XRPUSDT"], other: ["XAUUSD", "BTCUSDT", "EURUSD", "NQ", "AAPL"] };
const TEXT = {
  journal: ["Set up your trading journal", "Keep one journal for each account you trade. Name it and set where the balance starts."],
  trade: ["Log your first trade", "Use your last closed trade. The symbol and the result are enough, everything else can wait."],
  insights: ["Your journal is live", "These numbers come from what you just logged. Each new trade makes them more useful."],
};

const p2 = (n) => String(n).padStart(2, "0");
const isoDay = (back = 0) => { const d = new Date(); d.setDate(d.getDate() - back); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };

/* The free week, one box a day. Dates come from the plan on the server. */
function Pass({ plan }) {
  const left = Math.min(TRIAL_DAYS, plan.daysLeft);
  const days = Array.from({ length: left }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return d; });
  return (
    <div className={f.pass}>
      <div className={f.passHead}><b>JournalX <em>Pro</em></b><span>Free until {plan.until}</span></div>
      <ol className={f.days} aria-label={`${daysText(left)} of Pro`}>
        {days.map((d, i) => <li key={i} style={{ "--i": i }}><small>{d.toLocaleDateString("en-GB", { weekday: "short" })}</small><b className="st-num">{d.getDate()}</b></li>)}
      </ol>
      <ul className={f.open}>{["Unlimited trades", "Full history", "Every chart", "3 journals"].map((x) => <li key={x}><Check size={17} strokeWidth={2.6} aria-hidden="true" />{x}</li>)}</ul>
    </div>
  );
}

const NEXT = [
  ["trade", "Log another trade", "Yesterday's, or the one before", NotebookPen, "gold"],
  ["import", "Bring in your old trades", "From a broker or exchange file", FileUp, "plan"],
  ["rules", "Write your trading rules", "Then see what breaking them costs", ListChecks, "violet"],
];

function TradePreview({ name, sym, balance, symbol, amount, side, direction }) {
  const own = Boolean(symbol || amount);
  const value = own ? (side === "loss" ? -1 : 1) * (Number(amount) || 0) : 420;
  return (
    <Page title={name} note={own ? "Your trade" : "Sample trade"}>
      <div className={f.trade} data-tone={value < 0 ? "loss" : value > 0 ? "win" : "none"}>
        <b>{own ? symbol || "Symbol" : "XAUUSD"}{own && direction && <small>{direction === "long" ? "Long" : "Short"}</small>}</b><span className="st-num">{cash(value, sym, true)}</span>
      </div>
      <Facts items={[["Balance now", cash(balance, sym)], ["After this", cash(balance + value, sym), value]]} />
    </Page>
  );
}

function Results({ trades, name, sym, balance }) {
  const { net, wins, points } = useMemo(() => {
    const results = trades.map((t) => Number(t.pnl) || 0);
    let run = 0;
    const curve = [0, ...results.map((r) => (run += r))];
    const low = Math.min(...curve);
    const span = Math.max(...curve) - low || 1;
    const y = (v) => 90 - ((v - low) / span) * 80;
    return { net: run, wins: results.filter((r) => r > 0).length, points: { line: curve.map((v, i) => `${(i / Math.max(1, curve.length - 1)) * 300},${y(v)}`).join(" "), zero: y(0) } };
  }, [trades]);
  const last = trades[trades.length - 1];
  return (
    <Page title={name} note={`${trades.length} ${trades.length === 1 ? "trade" : "trades"}`}>
      <p className={f.small}>Balance</p>
      <p className={`${f.big} st-num`}>{cash(balance + net, sym)}</p>
      <svg className={f.curve} data-dir={net < 0 ? "down" : "up"} viewBox="0 0 300 100" preserveAspectRatio="none" role="img" aria-label={`Equity curve, ${cash(net, sym, true)} so far`}>
        <line x1="0" x2="300" y1={points.zero} y2={points.zero} /><polyline points={points.line} />
      </svg>
      <Facts items={[["Net result", cash(net, sym, true), net], ["Win rate", trades.length ? `${Math.round((wins / trades.length) * 100)}%` : "None yet"], ["Last trade", last?.symbol || "None yet"]]} />
    </Page>
  );
}

/* plan: planState() of this account. onFinish(next) with next = undefined |
   "edit" | "rules" | "import" | "upgrade" */
export default function FirstRunFlow({ open, step, account, trades = [], plan, onStepChange, onJournalSaved, onTradeLogged, onFinish, demo = false }) {
  const root = useRef(null);
  const heading = useRef(null);
  const [type, setType] = useState("personal");
  const [name, setName] = useState("");
  const [named, setNamed] = useState(false);
  const [currency, setCurrency] = useState("USD");
  const [balance, setBalance] = useState("");
  const [symbol, setSymbol] = useState("");
  const [amount, setAmount] = useState("");
  const [side, setSide] = useState("profit");
  const [direction, setDirection] = useState(null); // asked, never guessed
  const [when, setWhen] = useState("0"); // days ago, or "pick"
  const [date, setDate] = useState("");
  const [limit, setLimit] = useState(false);
  const [busy, setBusy] = useState(false);
  const { m, say, hush, at } = useSay();

  /* sign-up already made a "Default Journal"; any other name is the user's own */
  const ownName = account?.name && account.name !== "Default Journal" ? account.name : "";
  useEffect(() => {
    if (!account) return;
    setCurrency((account.currency || "USD").toUpperCase());
    if (account.startingBalance?.amount) setBalance(String(account.startingBalance.amount));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account?._id]);
  useEffect(() => { if (!named) setName(ownName || TYPES.find(([id]) => id === type)[1]); }, [type, named, ownName]);

  useModal(root, open);

  useEffect(() => {
    if (!open) return;
    root.current?.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
    if (step !== "insights") return;
    try {
      if (localStorage.getItem("jx-firstrun-celebrate") !== "1") return;
      localStorage.removeItem("jx-firstrun-celebrate");
      celebrate({ z: 10100 });
    } catch { /* private mode */ }
  }, [open, step]);

  const mine = useMemo(() => (account ? trades.filter((t) => !t.accountId || t.accountId === account._id) : trades), [trades, account]);

  if (!open) return null;

  const sym = symbolOf(currency);
  const start = Number(balance) || 0;
  const title = name.trim() || "Your journal";
  const free = Boolean(plan?.trial && plan.daysLeft > 0);
  const steps = plan && !free ? STEPS.map((x) => (x[0] === "insights" ? ["insights", "See results"] : x)) : STEPS;
  const [head, lead] = step === "insights" && free
    ? [plan.daysLeft >= TRIAL_DAYS ? "7 days of Pro, on us" : `${daysText(plan.daysLeft)} of Pro, on us`, "Your first trade is in and Pro is on. No card, nothing to cancel. After the 7 days you stay on Free unless you pick a plan."]
    : TEXT[step];
  const picks = POPULAR[currency] || POPULAR.other;
  const at0 = STEPS.findIndex(([id]) => id === step);
  const go = (to) => { hush(); onStepChange(to); };

  const saveJournal = async (e) => {
    e.preventDefault();
    if (!name.trim()) return say("bad", "Give your journal a name", "name");
    if (balance !== "" && Number.isNaN(Number(balance))) return say("bad", "Enter a number", "balance");
    setBusy(true);
    hush();
    try {
      if (demo) await new Promise((r) => setTimeout(r, 400));
      else {
        const res = account?._id
          ? await updateAccount(account._id, name.trim(), currency.toLowerCase(), start)
          : await createAccount(name.trim(), currency.toLowerCase(), start, type === "paper" ? "paper" : "spot");
        /* the dashboard re-reads this copy, so the new name and balance show at once */
        if (res.data?.userData) await saveToIndexedDB("user-data", res.data.userData);
      }
      if (!demo) { try { localStorage.setItem("jx-base-currency", currency); } catch { /* private mode */ } }
      await onJournalSaved?.({ name: name.trim(), currency, balance: start });
      go(mine.length ? "insights" : "trade");
    } catch (err) {
      say("bad", err?.response?.data?.message || "We could not save your journal. Try again.");
    } finally { setBusy(false); }
  };

  const saveTrade = async (e) => {
    e.preventDefault();
    if (!symbol.trim()) return say("bad", "Enter a symbol, or pick one below", "symbol");
    if (!direction) return say("bad", "Was it a long or a short?", "direction");
    if (amount === "" || Number.isNaN(Number(amount))) return say("bad", "Enter the result of the trade", "amount");
    if (when === "pick" && !(date && date <= isoDay())) return say("bad", "Pick the day it closed, today or earlier", "date");
    const day = when === "0" ? undefined : when === "pick" ? date : isoDay(Number(when));
    setBusy(true);
    setLimit(false);
    hush();
    const pnl = (side === "loss" ? -1 : 1) * Number(amount);
    try {
      const trade = demo
        ? { _id: `demo-${Date.now()}`, accountId: account?._id, symbol: symbol.trim(), direction, pnl }
        : await quickLogTrade({ accountId: account?._id, symbol, direction, pnl, day });
      if (!mine.length) { try { localStorage.setItem("jx-firstrun-celebrate", "1"); } catch { /* private mode */ } }
      await onTradeLogged?.(trade);
      setSymbol("");
      setDirection(null);
      setWhen("0");
      setAmount("");
      setSide("profit");
      go("insights");
    } catch (err) {
      setLimit(err?.code === "LIMIT");
      say("bad", err?.message || "We could not save the trade. Try again.");
    } finally { setBusy(false); }
  };

  return (
    <div className={`st ${siteFonts} ${f.root}`} ref={root} role="dialog" aria-modal="true" aria-labelledby="firstrun-title">
      <div className={f.top}>
        <div className="st-wrap">
          <span className={f.logo}>Journal<span>X</span></span>
          <ol className={f.steps} aria-label="Setup steps">
            {steps.map(([id, label], i) => <li key={id} data-state={i < at0 ? "done" : i === at0 ? "now" : undefined} aria-current={i === at0 ? "step" : undefined}>{label}</li>)}
          </ol>
          {step === "insights" ? <span /> : <Plain onClick={() => onFinish()}>Skip setup</Plain>}
        </div>
      </div>

      <div className={`st-wrap ${f.body}`} key={step}>
        <div>
          <p className={f.chip} data-tone={step === "insights" ? "win" : "gold"}>{step === "insights" ? <><Check size={17} strokeWidth={2.6} aria-hidden="true" /> Setup finished</> : `Step ${at0 + 1} of 3`}</p>
          <h1 id="firstrun-title" ref={heading} tabIndex={-1}>{head}</h1>
          <p className={f.lead}>{lead}</p>

          {step === "journal" && (
            <form className={s.form} onSubmit={saveJournal} noValidate>
              <Say m={m} />
              <div role="group" aria-labelledby="fr-type">
                <span className={f.legend} id="fr-type">What are you journaling?</span>
                <div className={f.types}>{TYPES.map(([id, label, tone]) => <button key={id} type="button" data-tone={tone} aria-pressed={type === id} onClick={() => setType(id)}>{label}</button>)}</div>
              </div>
              <JournalFields name={name} onName={(v) => { setName(v); setNamed(true); }} currency={currency} onCurrency={setCurrency} balance={balance} onBalance={setBalance} at={at} />
              <Submit busy={busy} busyText="Saving">Save and continue</Submit>
              {(free || !plan) && <p className={f.next}>Next: log one trade, then your 7 free days of Pro.</p>}
            </form>
          )}

          {step === "trade" && (
            <form className={s.form} onSubmit={saveTrade} noValidate>
              <Say m={m} />
              {limit && <Plain onClick={() => onFinish("upgrade")}>See Pro plans</Plain>}
              <div>
                <Text id="fr-symbol" label="Symbol" maxLength={20} autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder="XAUUSD" value={symbol} onChange={(v) => setSymbol(v.toUpperCase())} error={at("symbol")} />
                <div className={f.picks} role="group" aria-label="Popular symbols">{picks.map((p) => <button key={p} type="button" data-tone={symbolTone(p)} aria-pressed={symbol === p} onClick={() => { setSymbol(p); if (at("symbol")) hush(); }}>{p}</button>)}</div>
              </div>
              <div className={f.result}>
                <div>
                  <span className={f.legend}>Direction</span>
                  <Seg label="Direction" value={direction} onChange={(v) => { setDirection(v); if (at("direction")) hush(); }} options={[["long", "Long", "plan"], ["short", "Short", "plan"]]} />
                  {at("direction") && <p className={s.err} role="alert">{at("direction")}</p>}
                </div>
                <div><span className={f.legend}>Result</span><Seg label="Result" value={side} onChange={setSide} options={[["profit", "Won", "win"], ["loss", "Lost", "loss"]]} /></div>
              </div>
              <div>
                <Text id="fr-amount" label={`${side === "loss" ? "Loss" : "Profit"} after fees (${sym})`} inputMode="decimal" autoComplete="off" placeholder="0.00" value={amount} onChange={(v) => setAmount(cleanNumber(v))} error={at("amount")} />
              </div>
              <div>
                <span className={f.legend} id="fr-when">When did it close?</span>
                <div className={f.types} role="group" aria-labelledby="fr-when">{[["0", "Today"], ["1", "Yesterday"], ["pick", "Another day"]].map(([id, label]) => <button key={id} type="button" aria-pressed={when === id} onClick={() => setWhen(id)}>{label}</button>)}</div>
                {when === "pick" && <div className={f.date}><Text id="fr-date" type="date" label="Date" max={isoDay()} value={date} onChange={setDate} error={at("date")} /></div>}
              </div>
              <Submit busy={busy} busyText="Saving">Save trade</Submit>
              <Plain onClick={() => go("journal")} disabled={busy}>Back to journal details</Plain>
              <button type="button" className={f.file} onClick={() => onFinish("import")} disabled={busy}><FileUp size={19} aria-hidden="true" /><span>Already have a trade history? <b>Import a file instead</b></span></button>
            </form>
          )}

          {step === "insights" && (
            <div className={s.form}>
              {free && <Pass plan={plan} />}
              <button type="button" className="st-btn st-btn--gold" onClick={() => onFinish()}>Go to my dashboard</button>
            </div>
          )}
        </div>

        <div>
          {step === "journal" && <JournalPreview name={name} note={currency} currency={currency} balance={balance} />}
          {step === "trade" && <TradePreview name={title} sym={sym} balance={start} symbol={symbol} amount={amount} side={side} direction={direction} />}
          {step === "insights" && <Results trades={mine} name={title} sym={sym} balance={start} />}
          {step === "insights" && (
            <div className={f.after}>
              <span className={f.legend}>{mine.length < 3 ? `${3 - mine.length === 1 ? "One more trade" : `${3 - mine.length} more trades`} and JournalX starts looking for patterns` : "Good next steps"}</span>
              <ul className={pay.next}>
                {NEXT.map(([id, title, text, Icon, tone]) => (
                  <li key={id}><button type="button" data-tone={tone} onClick={() => (id === "trade" ? go("trade") : onFinish(id))}><i><Icon size={20} aria-hidden="true" /></i><span><b>{title}</b><small>{text}</small></span><ArrowUpRight size={18} aria-hidden="true" /></button></li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
