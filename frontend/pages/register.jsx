/* /register: name, email and password (or Google), then a 6-digit email code. */

import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import Cookies from "js-cookie";
import { Check, CreditCard, Sparkles, Undo2 } from "lucide-react";
import SiteHead from "@/components/site/SiteHead";
import AuthPage, { KeepNext } from "@/components/site/auth/AuthPage";
import { CAPTCHA_WAIT, Captcha, Code, Email, Google, Password, Plain, Say, Submit, Text, errText, formCss as s, post, useCaptcha, useSay, useWait } from "@/components/site/auth/parts";
import { nextPath } from "@/components/site/auth/next";
import { trackEmailVerified, trackSignUp } from "@/utils/gtag";

/* The code step survives a reload or a trip to the mail app on a phone. No
   password is kept, only which account the code belongs to. */
const PENDING = "jx-signup";
const readPending = () => {
  try {
    const p = JSON.parse(sessionStorage.getItem(PENDING));
    return p?.userId && Date.now() - p.at < 30 * 60 * 1000 ? p : null;
  } catch { return null; }
};
const keepPending = (p) => { try { if (p) sessionStorage.setItem(PENDING, JSON.stringify(p)); else sessionStorage.removeItem(PENDING); } catch { /* private mode */ } };

const INBOX = [[/@(gmail|googlemail)\.com$/i, "Gmail", "https://mail.google.com/mail/u/0/#inbox"], [/@(outlook|hotmail|live|msn)\./i, "Outlook", "https://outlook.live.com/mail/0/"], [/@(yahoo|ymail)\./i, "Yahoo Mail", "https://mail.yahoo.com/"], [/@(icloud|me|mac)\.com$/i, "iCloud Mail", "https://www.icloud.com/mail"]];

/* the server's words for a code that did not work, in plain ones */
const codeText = (err) => {
  const t = err.response?.data?.message || "";
  if (/expired|no verification/i.test(t)) return "That code has run out. Ask for a new one below.";
  if (/too many/i.test(t)) return "Too many tries with that code. Ask for a new one below.";
  if (/invalid/i.test(t)) return "That code does not match. Check the latest email.";
  return errText(err, "We could not check that code. Try again.");
};

const GETS = [["gold", Sparkles, "7 days of Pro, free"], ["plan", CreditCard, "No card needed"], ["violet", Undo2, "Then Free, unless you upgrade"]];

/* A new account must not inherit the last one's data. The theme and the
   referral tag belong to the visitor, so they stay. */
function clearLastAccount() {
  try {
    const keep = ["theme", "jx-ref"].map((k) => [k, localStorage.getItem(k)]).filter(([, v]) => v !== null);
    localStorage.clear();
    sessionStorage.clear();
    keep.forEach(([k, v]) => localStorage.setItem(k, v));
    window.indexedDB?.deleteDatabase?.("JX");
  } catch { /* best effort */ }
}

export default function RegisterPage() {
  const router = useRouter();
  const [step, setStep] = useState("form"); // form | code
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [code, setCode] = useState("");
  const [userId, setUserId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useWait();
  const check = useCaptcha();
  const { m, say, hush, at } = useSay();
  const [taken, setTaken] = useState(false); // this email already has an account
  const [back, setBack] = useState(null); // the page they came from
  const inbox = INBOX.find(([re]) => re.test(email.trim()));

  useEffect(() => {
    const ref = new URLSearchParams(window.location.search).get("ref");
    if (ref) { try { localStorage.setItem("jx-ref", ref); } catch { /* private mode */ } }
    if (Cookies.get("isVerified") === "yes") { router.replace("/dashboard"); return; }
    const to = nextPath() || "";
    setBack(/^\/(pricing|cryptobillingpage)/.test(to) ? "your plan" : null);
    const p = readPending();
    if (p) { setUserId(p.userId); setEmail(p.email); setStep("code"); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rules = [["8 characters", password.length >= 8], ["A letter", /[a-zA-Z]/.test(password)], ["A number", /\d/.test(password)]];

  const create = async () => {
    if (!name.trim()) return say("bad", "Enter your name", "name");
    if (!email.trim()) return say("bad", "Enter your email", "email");
    if (!rules.every(([, ok]) => ok)) return say("bad", "Use at least 8 characters, with a letter and a number", "password");
    if (!check.token) return say("bad", CAPTCHA_WAIT);
    setBusy(true);
    try {
      const res = await post("register", {
        name: name.trim(), email: email.trim(), password, turnstileToken: check.token,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      });
      clearLastAccount();
      setUserId(res.data?.userId);
      keepPending({ userId: res.data?.userId, email: email.trim(), at: Date.now() });
      setTaken(false);
      hush();
      setStep("code");
      setWait(60);
      trackSignUp("email");
    } catch (err) {
      check.renew();
      if (err.response?.status === 409) { setTaken(true); say("bad", "This email already has an account.", "email"); }
      else say("bad", errText(err, "We could not create your account. Try again."));
    } finally { setBusy(false); }
  };

  const confirm = async (value = code) => {
    if (busy) return undefined;
    if (value.length !== 6) return say("bad", "Enter all 6 digits", "code");
    setBusy(true);
    try {
      await post("verify-otp", { userId, otp: value });
      Cookies.set("isVerified", "yes", { path: "/", sameSite: "Strict", expires: 365000 });
      keepPending(null);
      trackEmailVerified();
      // the dashboard opens the journal setup on the first visit
      try { localStorage.setItem("jx-show-onboarding", "1"); } catch { /* private mode */ }
      router.push(nextPath() || "/dashboard");
    } catch (err) {
      say("bad", codeText(err), "code");
      setBusy(false);
    }
  };

  const resend = async () => {
    try {
      const { data } = await post("resend-otp", { userId });
      setWait(60);
      say("good", data?.remaining != null ? `We sent a new code. You can ask for ${data.remaining} more.` : "We sent a new code.");
    } catch (err) { say("bad", errText(err, "We could not send a new code.")); }
  };

  return (
    <>
      <SiteHead
        title="JournalX Sign Up, Create Your Free Trading Journal | journalx.app"
        shareTitle="JournalX Sign Up, Create Your Free Trading Journal"
        desc="Create your free JournalX trading journal at journalx.app. No card required. Log your trades, see what works and keep to your own rules."
        path="/register"
      />
      <AuthPage
        step={step === "form" ? "Step 1 of 2" : "Step 2 of 2"}
        title={step === "form" ? "Create your journal" : "Check your email"}
        lead={step === "form" ? (back ? `Create your account and we take you straight back to ${back}.` : "Start with every Pro feature open, on any account you trade.") : <>We sent a 6-digit code to <b>{email.trim()}</b>. It works for 5 minutes.</>}
        other={["Already have an account?", "Log in", "/login"]}
      >
        <form className={s.form} onSubmit={(e) => { e.preventDefault(); if (step === "form") create(); else confirm(); }} noValidate key={step}>
          <Say m={m} />
          {step === "form" ? (
            <>
              <ul className={s.gets} aria-label="What you get">
                {GETS.map(([tone, Icon, text]) => <li key={text} data-tone={tone}><Icon size={17} aria-hidden="true" />{text}</li>)}
              </ul>
              <Google>Sign up with Google</Google>
              <Text id="name" label="Name" autoComplete="name" placeholder="Your name" value={name} onChange={setName} error={at("name")} />
              <Email id="email" value={email} onChange={(v) => { setEmail(v); setTaken(false); }} error={at("email")} aside={taken ? <KeepNext href="/login">Log in instead</KeepNext> : undefined} />
              <Password id="password" label="Password" autoComplete="new-password" value={password} onChange={setPassword} error={at("password")} show={show} onShow={() => setShow(!show)} />
              <ul className={s.rules} aria-label="Your password needs">
                {rules.map(([label, ok]) => <li key={label} data-ok={ok ? "" : undefined}>{ok && <Check size={17} aria-hidden="true" />}{label}{ok && <span className="st-sr"> done</span>}</li>)}
              </ul>
              <Captcha check={check} />
              <Submit busy={busy} busyText="Creating your account">Create account</Submit>
              <p>Already have an account? <KeepNext href="/login">Log in</KeepNext></p>
            </>
          ) : (
            <>
              <Code value={code} onChange={(v) => { setCode(v); if (v.length === 6 && v !== code) confirm(v); }} error={at("code")} />
              {inbox && <a className="st-btn" href={inbox[2]} target="_blank" rel="noreferrer">Open {inbox[1]}</a>}
              <Submit busy={busy} busyText="Checking your code">Confirm and start</Submit>
              <div className={s.pair}>
                <Plain onClick={() => { hush(); keepPending(null); setCode(""); check.renew(); setStep("form"); }}>Use a different email</Plain>
                <Plain onClick={resend} disabled={wait > 0}>{wait > 0 ? `New code in ${wait}s` : "Send a new code"}</Plain>
              </div>
              <p className={s.hint}>Nothing there? Look in spam or promotions.</p>
            </>
          )}
        </form>
      </AuthPage>
    </>
  );
}
RegisterPage.site = true;
