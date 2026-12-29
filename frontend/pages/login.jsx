/* /login: password, Google, or a one-time code by email. Accounts that never
   confirmed their email go through the same code step. */

import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import Cookies from "js-cookie";
import SiteHead from "@/components/site/SiteHead";
import AuthPage, { KeepNext } from "@/components/site/auth/AuthPage";
import { CAPTCHA_WAIT, Captcha, Code, Email, Google, Password, Plain, Say, Submit, errText, formCss as s, post, useCaptcha, useSay, useWait } from "@/components/site/auth/parts";
import { nextPath } from "@/components/site/auth/next";
import { saveToIndexedDB } from "@/utils/indexedDB";

export default function LoginPage() {
  const router = useRouter();
  const [step, setStep] = useState("password"); // password | ask | code
  const [mode, setMode] = useState("login"); // what the code is for: login | verify
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [code, setCode] = useState("");
  const [userId, setUserId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useWait();
  const check = useCaptcha();
  const { m, say, hush, at } = useSay();

  useEffect(() => {
    if (Cookies.get("isVerified") === "yes") router.replace("/dashboard");
    else if (new URLSearchParams(window.location.search).get("error")) say("bad", "Google sign-in did not finish. Try again, or use your email.");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const go = (to) => { hush(); setCode(""); setStep(to); };

  const finish = async (userData) => {
    Cookies.set("isVerified", "yes", { path: "/", sameSite: "Strict", expires: 365000 });
    if (userData) {
      try { await saveToIndexedDB("user-data", userData); } catch { /* cache only */ }
      if (userData.name) localStorage.setItem("userName", userData.name);
    }
    router.push(nextPath() || "/dashboard");
  };

  const logIn = async () => {
    if (!email.trim()) return say("bad", "Enter your email", "email");
    if (!password) return say("bad", "Enter your password", "password");
    if (!check.token) return say("bad", CAPTCHA_WAIT);
    setBusy(true);
    try {
      const res = await post("login", { email: email.trim(), password, turnstileToken: check.token });
      await finish(res.data?.userData);
    } catch (err) {
      check.renew();
      const id = err.response?.status === 403 && err.response.data?.userId;
      if (!id) say("bad", errText(err, "That did not work. Try again."));
      else {
        setUserId(id);
        setMode("verify");
        go("code");
        try {
          await post("resend-otp", { userId: id });
          setWait(60);
          say("info", "Your email is not confirmed yet, so we sent you a new code.");
        } catch {
          say("info", "Your email is not confirmed yet. Enter the code we sent you.");
        }
      }
    } finally { setBusy(false); }
  };

  const sendCode = async () => {
    if (!email.trim()) return say("bad", "Enter your email", "email");
    if (!check.token) return say("bad", CAPTCHA_WAIT);
    setBusy(true);
    try {
      const res = await post("login-otp/request", { email: email.trim(), turnstileToken: check.token });
      if (res.data?.userId) setUserId(res.data.userId);
      setMode("login");
      go("code");
      setWait(60);
      if (step === "code") say("good", "We sent a new code.");
    } catch (err) {
      say("bad", errText(err, "We could not send the code. Try again."));
    } finally { check.renew(); setBusy(false); }
  };

  const enterCode = async () => {
    if (code.length !== 6) return say("bad", "Enter all 6 digits", "code");
    if (mode === "login" && !check.token) return say("bad", CAPTCHA_WAIT);
    setBusy(true);
    try {
      const res = mode === "login"
        ? await post("login-otp/verify", { userId, otp: code, turnstileToken: check.token })
        : await post("verify-otp", { userId, otp: code });
      await finish(res.data?.userData);
    } catch (err) {
      if (mode === "login") check.renew();
      say("bad", errText(err, "That code did not work"), "code");
    } finally { setBusy(false); }
  };

  const resend = async () => {
    if (mode === "login") return sendCode();
    try {
      const { data } = await post("resend-otp", { userId });
      setWait(60);
      say("good", data?.remaining != null ? `We sent a new code. You can ask for ${data.remaining} more.` : "We sent a new code.");
    } catch (err) { say("bad", errText(err, "We could not send a new code.")); }
  };

  const submit = (e) => { e.preventDefault(); ({ password: logIn, ask: sendCode, code: enterCode })[step](); };

  return (
    <>
      <SiteHead
        title="JournalX Login, Sign In to Your Trading Journal | journalx.app"
        shareTitle="JournalX Login, Sign In to Your Trading Journal"
        desc="Log in to JournalX, the trading journal that gives you trade log analysis in seconds. Access your dashboard, equity curve, R-multiples and discipline analytics at journalx.app."
        path="/login"
      />
      <AuthPage
        title={step === "code" ? "Check your email" : step === "ask" ? "Log in with a code" : "Log in to JournalX"}
        lead={step === "code" ? <>We sent a 6-digit code to <b>{email.trim()}</b>.</> : step === "ask" ? "We will email you a code that works once. No password needed." : "Pick up your journal where you left off."}
        other={["New to JournalX?", "Create account", "/register"]}
      >
        <form className={s.form} onSubmit={submit} noValidate key={step}>
          <Say m={m} />
          {step === "password" && (
            <>
              <Google>Continue with Google</Google>
              <Email id="email" value={email} onChange={setEmail} error={at("email")} />
              <Password id="password" label="Password" aside={<a className="st-link" href="/forgot-password">Forgot password?</a>} autoComplete="current-password" value={password} onChange={setPassword} error={at("password")} show={show} onShow={() => setShow(!show)} />
            </>
          )}
          {step === "ask" && <Email id="email" value={email} onChange={setEmail} error={at("email")} autoFocus />}
          {step === "code" && <Code value={code} onChange={setCode} error={at("code")} />}

          {!(step === "code" && mode === "verify") && <Captcha check={check} />}
          <Submit busy={busy} busyText="One moment">{step === "ask" ? "Email me a code" : "Log in"}</Submit>

          {step === "password" && <Plain onClick={() => go("ask")}>Email me a login code instead</Plain>}
          {step === "ask" && <Plain onClick={() => go("password")}>Use my password</Plain>}
          {step === "code" && (
            <div className={s.pair}>
              <Plain onClick={() => go(mode === "login" ? "ask" : "password")}>Use a different email</Plain>
              <Plain onClick={resend} disabled={wait > 0 || busy}>{wait > 0 ? `New code in ${wait}s` : "Send a new code"}</Plain>
            </div>
          )}
          {step === "password" && <p>New to JournalX? <KeepNext href="/register">Create a free account</KeepNext></p>}
        </form>
      </AuthPage>
    </>
  );
}
LoginPage.site = true;
