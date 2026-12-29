/* Pay with USDT: pick a network, send to our address, tell us about it.
   Someone on our side confirms each transfer, which switches the plan on even if
   this page is closed. Asking the server again is harmless, creating a second
   order is not, so an order is remembered and reused. */

import { useEffect, useState } from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import axios from "axios";
import { QRCodeSVG } from "qrcode.react";
import AuthPage from "@/components/site/auth/AuthPage";
import { Plain, Say, Text, errText, useSay } from "@/components/site/auth/parts";
import { loginAndReturn } from "@/components/site/auth/next";
import { Page } from "@/components/authFlow/JournalParts";
import { Rows } from "@/components/payments/CheckoutWindow";
import { buildPlansConfig } from "@/utils/plans";
import s from "@/components/payments/Pay.module.css";

const API = process.env.NEXT_PUBLIC_API_URL;
const SAVED = "jx-crypto-order";
const DAY = 864e5;
const WAIT = 300; // seconds of checking before we say it is taking long

/* Addresses must match NETWORK_ADDRESSES in backend/controllers/cryptoPaymentsCtrl.js */
const EVM = "0x26013fc3db5eac1c4ff6cf28a107eca908f2f35f";
const HEX = { re: /^0x[a-fA-F0-9]{64}$/, say: "0x followed by 64 letters and numbers" };
const NETWORKS = [
  { id: "trc20", name: "Tron", tag: "TRC20", note: "Low fee, about a minute", address: "TV1R4rhR8xJYZD1axRiKoHN2bAsn8SJwaN", tx: { re: /^[a-fA-F0-9]{64}$/, say: "64 letters and numbers, without 0x" }, view: "https://tronscan.org/#/transaction/" },
  { id: "bep20", name: "BNB Smart Chain", tag: "BEP20", note: "Low fee, about a minute", address: EVM, tx: HEX, view: "https://bscscan.com/tx/" },
  { id: "sol", name: "Solana", tag: "SPL", note: "Very low fee, seconds", address: "bvy3Ye5ZDMfpGDkwpnKSAbBbPybWJfaEYQkK3w8DcZt", tx: { re: /^[1-9A-HJ-NP-Za-km-z]{80,90}$/, say: "87 or 88 letters and numbers" }, view: "https://solscan.io/tx/" },
  { id: "ton", name: "Toncoin", tag: "TON", note: "Low fee, seconds", address: "UQAGm_9b3_y6hjIshL2A-XZ36Cp7RW_tOX3NoVnxdOA94S-Z", tx: { re: /^([a-fA-F0-9]{64}|[A-Za-z0-9+/_-]{43,44}=?)$/, say: "44 or 64 letters and numbers" }, view: "https://tonviewer.com/transaction/" },
  { id: "avaxc", name: "Avalanche", tag: "C-Chain", note: "Low fee, seconds", address: EVM, tx: HEX, view: "https://snowtrace.io/tx/" },
  { id: "erc20", name: "Ethereum", tag: "ERC20", note: "Higher fee, 2 to 5 minutes", address: EVM, tx: HEX, view: "https://etherscan.io/tx/" },
];
const TITLES = { yearly: "Pro, yearly", monthly: "Pro, monthly", lifetime: "Lifetime" };

const readSaved = () => { try { return JSON.parse(localStorage.getItem(SAVED)); } catch { return null; } };
const save = (v) => { try { if (v) localStorage.setItem(SAVED, JSON.stringify(v)); else localStorage.removeItem(SAVED); } catch { /* private mode */ } };

function Copy({ label, value, note, children }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(value); setDone(true); setTimeout(() => setDone(false), 1800); } catch { /* select it by hand */ }
  };
  return (
    <div className={s.copy}>
      <span>{label}</span>
      {children}
      <button type="button" className="st-btn st-btn--sm" onClick={copy} aria-label={`Copy ${label.toLowerCase()}`}>{done ? "Copied" : "Copy"}</button>
      <p className={s.fine}>{note}</p>
    </div>
  );
}

export default function CryptoPayment() {
  const router = useRouter();
  const [plan, setPlan] = useState(null);
  const [ready, setReady] = useState("checking"); // checking | yes | offline
  const [stage, setStage] = useState("network"); // network | send | confirm | wait
  const [netId, setNetId] = useState("trc20");
  const [ticks, setTicks] = useState({ net: false, amount: false });
  const [hash, setHash] = useState("");
  const [noHash, setNoHash] = useState(false);
  const [busy, setBusy] = useState(false);
  const [order, setOrder] = useState(null); // { id, hash, net }
  const [round, setRound] = useState(0);
  const [slow, setSlow] = useState(false);
  const [userId, setUserId] = useState(null);
  const { m, say, hush, at } = useSay();

  /* The price comes from our own list, not from the address bar. Nobody sees an
     address until we know their payment can be matched to an account. */
  const check = async () => {
    setReady("checking");
    const period = new URLSearchParams(window.location.search).get("period");
    if (!TITLES[period]) { router.replace("/pricing"); return; }
    const p = buildPlansConfig()[period];
    setPlan({ period, planName: p.planName, amount: p.amount });
    let me;
    try {
      const res = await axios.get(`${API}/api/auth/user-info`, { withCredentials: true });
      me = res.data?.userData?._id;
    } catch (err) {
      if (err.response && err.response.status < 500) loginAndReturn(router);
      else setReady("offline");
      return;
    }
    setUserId(me);
    const old = readSaved();
    if (old?.id && old.user === me && old.period === period && Date.now() - old.at < DAY) {
      setNetId(old.net);
      setHash(old.hash || "");
      setNoHash(!old.hash);
      setOrder({ id: old.id, hash: old.hash || "", net: old.net });
      setStage("wait");
    }
    setReady("yes");
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { check(); }, []);

  useEffect(() => {
    if (stage !== "wait" || !order || !plan) return undefined;
    let live = true;
    let timer;
    const began = Date.now();
    const ask = async () => {
      try {
        const res = await axios.post(`${API}/api/crypto-payments/verify-payment`, { orderId: order.id }, { withCredentials: true });
        if (!live) return;
        if (res.data.success) {
          save(null);
          const q = new URLSearchParams({ planName: plan.planName, period: plan.period, amount: plan.amount, method: "crypto", orderId: order.id, isLifetime: String(plan.period === "lifetime") });
          router.push(`/subscription-success?${q}`);
          return;
        }
      } catch { /* try again on the next turn */ }
      if (!live) return;
      if (Date.now() - began >= WAIT * 1000) { setSlow(true); return; }
      timer = setTimeout(ask, 10000);
    };
    setSlow(false);
    timer = setTimeout(ask, 3000);
    return () => { live = false; clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, order, plan, round]);

  const go = (to) => { hush(); setStage(to); window.scrollTo(0, 0); };
  const net = NETWORKS.find((n) => n.id === netId);
  const tx = hash.trim();

  const confirm = async (e) => {
    e.preventDefault();
    if (!noHash && !net.tx.re.test(tx)) return say("bad", tx ? `That does not look like a ${net.tag} hash. It should be ${net.tx.say}.` : "Paste the hash, or tick the box below", "tx");
    const sent = noHash ? "" : tx;
    if (order && order.hash === sent && order.net === netId) { go("wait"); return; }
    setBusy(true);
    hush();
    try {
      const now = new Date();
      const end = new Date(now);
      if (plan.period === "lifetime") end.setFullYear(end.getFullYear() + 100);
      else if (plan.period === "yearly") end.setFullYear(end.getFullYear() + 1);
      else end.setMonth(end.getMonth() + 1);
      const { data } = await axios.post(`${API}/api/crypto-payments/create-order`, {
        planName: plan.planName, period: plan.period, amount: plan.amount, network: netId, currency: "USDT",
        startAt: now.toISOString(), expiresAt: end.toISOString(), ...(sent ? { txHash: sent } : {}),
      }, { withCredentials: true });
      if (!data.success || !data.orderId) throw new Error("no order");
      save({ id: data.orderId, user: userId, period: plan.period, net: netId, hash: sent, at: Date.now() });
      setOrder({ id: data.orderId, hash: sent, net: netId });
      go("wait");
    } catch (err) {
      say("bad", `${errText(err, "We could not save your payment details.")} Your transfer is safe. Do not send it again.`);
    } finally { setBusy(false); }
  };

  const mail = order && `mailto:support@journalx.app?subject=${encodeURIComponent("Crypto payment check")}&body=${encodeURIComponent(`Order: ${order.id}\nNetwork: ${net.tag}\nTransaction hash: ${order.hash || "not available"}\n`)}`;
  const steps = { network: 1, send: 2, confirm: 3 };
  const text = {
    network: ["Choose a network", "Pick the network you will send USDT on. Your wallet or exchange has to use the same one, or the money is lost."],
    send: [`Send ${plan?.amount} USDT`, `Send USDT on ${net.name} (${net.tag}) to the address below. Come back here when it is on its way.`],
    confirm: ["Confirm your transfer", "Paste the transaction hash from your wallet or your exchange's withdrawal history, so we can find your payment."],
    wait: slow ? ["This is taking longer than usual", "Your order is saved, so do not send the money again. We switch your plan on as soon as we have confirmed the transfer."]
      : ["We are checking your transfer", "We confirm each transfer ourselves. You can close this page: your plan switches on as soon as we have confirmed it."],
  };
  const [title, lead] = ready === "yes" ? text[stage] : ready === "offline" ? ["We cannot take payments right now", "We could not reach JournalX. Do not send any money yet. Check your connection and try again."] : ["Pay with USDT", "Opening your order."];

  return (
    <>
      <Head><title>Pay with USDT | JournalX</title><meta name="robots" content="noindex, nofollow" /></Head>
      <AuthPage
        roomy title={title} lead={lead}
        step={ready === "yes" && steps[stage] ? `Step ${steps[stage]} of 3` : undefined}
        aside={plan && ready === "yes" ? (
          <Page title="Your order" note="JournalX">
            <Rows items={[["Plan", TITLES[plan.period]], stage !== "network" && ["Network", `${net.name} (${net.tag})`], order && ["Order", order.id], ["Total", `${plan.amount} USDT`, "total"]]} />
            <p className={s.fine}>Paid once{plan.period === "lifetime" ? "" : ", it does not renew"}. Crypto payments may not be refundable, see our <a className="st-link" href="/refund-policy" target="_blank" rel="noreferrer">refund policy</a>.</p>
          </Page>
        ) : <span />}
      >
        {ready === "checking" && <div className={s.hold} />}
        {ready === "offline" && <div className={s.block}><div className={s.acts}><button type="button" className="st-btn st-btn--gold" onClick={check}>Try again</button><a className="st-link" href="/pricing">Back to pricing</a></div></div>}

        {ready === "yes" && stage === "network" && (
          <form className={s.block} onSubmit={(e) => { e.preventDefault(); go("send"); }}>
            <fieldset className={s.set}>
              <legend className="st-sr">Network</legend>
              <div className={s.nets}>
                {NETWORKS.map((n) => (
                  <label key={n.id} className={s.opt}>
                    <input type="radio" name="network" value={n.id} checked={netId === n.id} onChange={() => { setNetId(n.id); setHash(""); setTicks({ net: false, amount: false }); }} />
                    <span><b>{n.name} ({n.tag})</b><small>{n.note}</small></span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className={s.acts}><button type="submit" className="st-btn st-btn--gold">Continue with {net.name}</button><a className="st-link" href="/pricing">Pay another way</a></div>
          </form>
        )}

        {ready === "yes" && stage === "send" && (
          <div className={s.block}>
            <div className={s.send}>
              <div className={s.qr}><QRCodeSVG value={net.address} size={208} level="M" title={`JournalX address on ${net.name}`} />Scan for the address</div>
              <div>
                <Copy label="Amount" value={plan.amount} note="Add the network fee on top, so the full amount reaches us."><b className="st-num">{plan.amount} USDT</b></Copy>
                <Copy label="Address" value={net.address} note={`After pasting, check that it starts with ${net.address.slice(0, 4)} and ends with ${net.address.slice(-4)}.`}><code>{net.address}</code></Copy>
              </div>
            </div>
            <div className={s.checks}>
              <label className={s.check}><input type="checkbox" checked={ticks.net} onChange={(e) => setTicks({ ...ticks, net: e.target.checked })} /><span>I sent <b>USDT</b> on <b>{net.name} ({net.tag})</b>, not another coin or network</span></label>
              <label className={s.check}><input type="checkbox" checked={ticks.amount} onChange={(e) => setTicks({ ...ticks, amount: e.target.checked })} /><span>At least <b>{plan.amount} USDT</b> will arrive after fees</span></label>
            </div>
            <div className={s.acts}><button type="button" className="st-btn st-btn--gold" disabled={!ticks.net || !ticks.amount} onClick={() => go("confirm")}>I have sent it</button><Plain onClick={() => go("network")}>Change network</Plain></div>
          </div>
        )}

        {ready === "yes" && stage === "confirm" && (
          <form className={s.block} onSubmit={confirm} noValidate>
            <Say m={m} />
            <Text id="tx" label="Transaction hash" autoComplete="off" autoCapitalize="none" spellCheck={false} disabled={noHash} value={hash} onChange={(v) => { setHash(v); hush(); }} error={at("tx")} hint={`On ${net.tag} this is ${net.tx.say}.`} />
            <label className={s.check}><input type="checkbox" checked={noHash} onChange={(e) => { setNoHash(e.target.checked); hush(); }} /><span>I do not have the hash. Look for my payment by amount, which can take longer.</span></label>
            <div className={s.acts}><button type="submit" className="st-btn st-btn--gold" disabled={busy}>{busy ? "Saving" : "Confirm my payment"}</button><Plain onClick={() => go("send")}>Back to the address</Plain></div>
          </form>
        )}

        {ready === "yes" && stage === "wait" && order && (
          <div className={s.block}>
            <ol className={s.wait}>
              <li data-state="done"><b>Order saved</b>{order.hash ? "We have your transaction hash." : `We are looking for ${plan.amount} USDT on ${net.name}.`}</li>
              <li data-state="now"><b>Confirming your transfer</b><span role="status">{slow ? "Not confirmed yet." : "This page checks again every 10 seconds."}</span></li>
              <li><b>{TITLES[plan.period]} switches on</b>This page moves on by itself when that happens.</li>
            </ol>
            <div className={s.acts}>
              {slow && <button type="button" className="st-btn st-btn--gold" onClick={() => setRound(round + 1)}>Check again</button>}
              <a className="st-btn" href={mail}>Email support</a>
              {order.hash && <a className="st-link" href={`${net.view}${order.hash}`} target="_blank" rel="noreferrer">See it on the blockchain</a>}
              <Plain onClick={() => go("confirm")}>Fix the hash</Plain>
            </div>
          </div>
        )}
      </AuthPage>
    </>
  );
}
CryptoPayment.site = true;
