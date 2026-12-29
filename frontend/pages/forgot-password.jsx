/* /forgot-password: email, then code + new password, then done. */

import { useState } from "react";
import Head from "next/head";
import AuthPage from "@/components/site/auth/AuthPage";
import { Code, Email, Password, Plain, Say, Submit, errText, formCss as s, post, useSay, useWait } from "@/components/site/auth/parts";

export default function ForgotPasswordPage() {
  const [step, setStep] = useState("email"); // email | reset | done
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useWait();
  const { m, say, hush, at } = useSay();

  const send = async () => {
    if (!email.trim()) return say("bad", "Enter your email", "email");
    setBusy(true);
    try {
      await post("forgot-password", { email: email.trim() });
      if (step === "reset") say("good", "We sent a new code."); else hush();
      setStep("reset");
      setWait(60);
    } catch (err) {
      say("bad", errText(err, "That did not work. Try again."));
    } finally { setBusy(false); }
  };

  const reset = async () => {
    if (code.length !== 6) return say("bad", "Enter all 6 digits", "code");
    if (password.length < 8) return say("bad", "Use at least 8 characters", "password");
    setBusy(true);
    try {
      await post("reset-password", { email: email.trim(), otp: code, newPassword: password });
      hush();
      setStep("done");
    } catch (err) {
      say("bad", errText(err, "We could not change your password. Check the code."));
    } finally { setBusy(false); }
  };

  return (
    <>
      <Head>
        <title>Reset Password, JournalX Trading Journal | journalx.app</title>
        <meta name="description" content="Reset your JournalX password securely at journalx.app and get back to your trading journal." />
        <meta name="robots" content="noindex, follow" />
        <link rel="canonical" href="https://journalx.app/forgot-password" />
      </Head>
      <AuthPage
        title={step === "email" ? "Reset your password" : step === "reset" ? "Set a new password" : "Password changed"}
        lead={step === "email" ? "Enter your email and we will send you a 6-digit code." : step === "reset" ? <>If <b>{email.trim()}</b> has an account, a code is on its way to it.</> : "Log in with your new password."}
        other={["Remembered it?", "Log in", "/login"]}
      >
        {step === "done" ? (
          <div className={s.form}><a className="st-btn st-btn--gold" href="/login">Log in</a></div>
        ) : (
          <form className={s.form} onSubmit={(e) => { e.preventDefault(); (step === "email" ? send : reset)(); }} noValidate key={step}>
            <Say m={m} />
            {step === "email" ? (
              <>
                <Email id="email" value={email} onChange={setEmail} error={at("email")} autoFocus />
                <Submit busy={busy} busyText="Sending">Email me a code</Submit>
              </>
            ) : (
              <>
                <Code value={code} onChange={setCode} error={at("code")} />
                <Password id="password" label="New password" hint="At least 8 characters" autoComplete="new-password" value={password} onChange={setPassword} error={at("password")} show={show} onShow={() => setShow(!show)} />
                <Submit busy={busy} busyText="Saving">Change password</Submit>
                <div className={s.pair}>
                  <Plain onClick={() => { hush(); setCode(""); setStep("email"); }}>Use a different email</Plain>
                  <Plain onClick={send} disabled={wait > 0 || busy}>{wait > 0 ? `New code in ${wait}s` : "Send a new code"}</Plain>
                </div>
              </>
            )}
          </form>
        )}
      </AuthPage>
    </>
  );
}
ForgotPasswordPage.site = true;
