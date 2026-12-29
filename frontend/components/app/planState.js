/* What the trader sees about their own plan. One place, so the sidebar, the
   notices, Settings and the checkout never disagree.

   kind: lifetime | pro | trial | expiring (2 days or less) | expired | free
   trial: true when it is the free week every new account starts with.
   The server stores that week as a dated Pro plan with no payment source, so
   it is recognised by its length: anything that was paid for lasts a month or
   more, or has a source. */

const DAY = 864e5;
export const TRIAL_DAYS = 7;
const ENDED_FOR = 14; // days the "has ended" wording stays before plain Free

const time = (d) => { const t = d ? new Date(d).getTime() : NaN; return Number.isNaN(t) ? null : t; };
export const planDay = (d) => (time(d) == null ? null : new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" }));
export const daysText = (n) => `${n} day${n === 1 ? "" : "s"}`;

export function isTrial(sub) {
  if (!sub) return false;
  if (sub.type === "trial") return true;
  if (sub.type === "recurring" || (sub.source && sub.source !== "none")) return false;
  const from = time(sub.startAt);
  const to = time(sub.expiresAt);
  if (from == null || to == null) return false;
  const span = (to - from) / DAY;
  return span > 0 && span <= TRIAL_DAYS + 1;
}

/* a paid or trial plan the server has switched on */
export function planIsOn(sub) {
  const plan = (sub?.plan || "").toLowerCase();
  return sub?.status === "active" && (plan.includes("pro") || plan.includes("lifetime"));
}

/* changes whenever the server applies a payment, even Pro on top of Pro */
export const planSig = (sub) => [sub?.plan, sub?.status, sub?.type, sub?.source, sub?.startAt, sub?.expiresAt, sub?.createdAt].map((x) => x || "").join("|");

/* used: trades logged this month, to show what Free would mean for this trader */
export function planState(sub, used = 0) {
  const plan = (sub?.plan || "free").toLowerCase();
  const on = planIsOn(sub);
  if (on && plan.includes("lifetime")) return { kind: "lifetime", show: false };

  const trial = isTrial(sub);
  const end = time(sub?.expiresAt);
  const daysLeft = end == null ? null : Math.ceil((end - Date.now()) / DAY);
  const until = planDay(sub?.expiresAt);
  const over = used > 20 ? `You have logged ${used} trades this month. Free has room for 20.` : "Free keeps 20 trades a month, 1 journal and the last 30 days in view.";

  if (on && (daysLeft == null || daysLeft > 0)) {
    if (trial && daysLeft > 2) return { kind: "trial", trial, show: true, daysLeft, until, title: "Keep Pro after your free week", sub: `Pro is free until ${until}. Pick a plan to keep unlimited trades and your full history after that.` };
    if (daysLeft == null || daysLeft > 2 || sub.type === "recurring") return { kind: "pro", show: false, daysLeft, until };
    return trial
      ? { kind: "expiring", trial, show: true, daysLeft, until, title: `Your free week of Pro ends in ${daysText(daysLeft)}`, sub: over }
      : { kind: "expiring", show: true, daysLeft, until, title: `Your Pro plan ends in ${daysText(daysLeft)}`, sub: "Renew now to keep unlimited trades, full history and analytics." };
  }

  // the server turns a lapsed plan into free/expired and keeps its dates
  const ended = sub?.status === "expired" || (on && daysLeft <= 0);
  if (ended && end != null && Date.now() - end < ENDED_FOR * DAY) {
    return trial
      ? { kind: "expired", trial, show: true, title: "Your free week of Pro is over", sub: "Every trade you logged is still saved. On Free you see the last 30 days and can log 20 trades a month." }
      : { kind: "expired", show: true, title: "Your Pro plan has ended", sub: "Every trade is still saved. Renew to see your full history and log without a limit." };
  }
  return { kind: "free", show: true, title: "You're on the Free plan", sub: "Unlimited trades, full history and advanced analytics are one step away." };
}
