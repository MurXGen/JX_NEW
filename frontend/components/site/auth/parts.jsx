/* Form parts for the sign-in and first-run screens. */

import { useEffect, useState } from "react";
import axios from "axios";
import { Turnstile } from "@marsidev/react-turnstile";
import { Eye, EyeOff } from "lucide-react";
import { rememberNext } from "./next";
import s from "./Auth.module.css";

const API = `${process.env.NEXT_PUBLIC_API_URL}/api/auth`;

export const post = (path, body) => axios.post(`${API}/${path}`, body, { withCredentials: true });
export const errText = (err, fallback) =>
  err.response?.data?.message || (err.response ? fallback : "We could not reach JournalX. Check your connection and try again.");

/* One message at a time, optionally tied to a field: say("bad", text, "email") */
export function useSay() {
  const [m, setM] = useState(null);
  return { m, say: (tone, text, field) => setM({ tone, text, field }), hush: () => setM(null), at: (field) => (m?.field === field ? m.text : null) };
}

export function Say({ m }) {
  const show = m && !m.field;
  return (
    <div aria-live="polite" className={s.live}>
      {show && <p className={s.say} data-tone={m.tone === "bad" ? "loss" : m.tone === "good" ? "win" : "plan"} role={m.tone === "bad" ? "alert" : undefined}>{m.text}</p>}
    </div>
  );
}

export function useWait() {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (!left) return undefined;
    const id = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(id);
  }, [left]);
  return [left, setLeft];
}

export function Text({ id, label, aside, error, hint, end, onChange, className = "", ...rest }) {
  return (
    <div className={className || undefined}>
      <div className={s.label}><label htmlFor={id}>{label}</label>{aside}</div>
      <div className={s.box}>
        <input id={id} className={s.input} data-end={end ? "" : undefined} aria-invalid={error ? true : undefined} aria-describedby={error || hint ? `${id}-note` : undefined} onChange={(e) => onChange(e.target.value)} {...rest} />
        {end}
      </div>
      {(error || hint) && <p id={`${id}-note`} className={error ? s.err : s.hint} role={error ? "alert" : undefined}>{error || hint}</p>}
    </div>
  );
}

const DOMAINS = ["gmail.com", "outlook.com", "yahoo.com", "icloud.com", "hotmail.com", "proton.me"];

export function Email({ id, value, ...rest }) {
  const [name, host] = value.split("@");
  const offer = name && host !== undefined ? DOMAINS.filter((d) => d.startsWith(host.toLowerCase()) && d !== host) : [];
  return (
    <>
      <Text id={id} label="Email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder="you@example.com" list={`${id}-list`} value={value} {...rest} />
      <datalist id={`${id}-list`}>{offer.map((d) => <option key={d} value={`${name}@${d}`} />)}</datalist>
    </>
  );
}

export function Password({ show, onShow, ...rest }) {
  return (
    <Text
      type={show ? "text" : "password"}
      end={<button type="button" className={s.eye} aria-label={show ? "Hide password" : "Show password"} onClick={onShow}>{show ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}</button>}
      {...rest}
    />
  );
}

/* One field rather than six boxes: paste, autofill and screen readers just work. */
export function Code({ value, onChange, error }) {
  return (
    <Text id="code" className={s.code} label="6-digit code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus value={value} onChange={(v) => onChange(v.replace(/\D/g, "").slice(0, 6))} error={error} />
  );
}

/* A Turnstile token works once. After any request that used it, change `round`
   to get a fresh check, or the next try fails on the server. */
export function useCaptcha() {
  const [token, setToken] = useState("");
  const [round, setRound] = useState(0);
  return { token, setToken, round, renew: () => { setToken(""); setRound((r) => r + 1); } };
}
export const CAPTCHA_WAIT = "The security check has not finished yet. Give it a moment and try again.";

export function Captcha({ check }) {
  const [theme, setTheme] = useState(null);
  useEffect(() => { setTheme(document.documentElement.getAttribute("data-site-theme") === "dark" ? "dark" : "light"); }, []);
  return (
    <div className={s.captcha}>
      {theme && (
        <Turnstile
          key={check.round}
          siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
          options={{ size: "flexible", theme }}
          onSuccess={check.setToken}
          onExpire={() => check.setToken("")}
          onError={() => check.setToken("")}
        />
      )}
    </div>
  );
}

export function Submit({ busy, busyText, children }) {
  return <button type="submit" className={`st-btn st-btn--gold ${s.wide}`} disabled={busy} aria-busy={busy || undefined}>{busy ? busyText : children}</button>;
}

export function Plain(props) {
  return <button type="button" className={s.plain} {...props} />;
}

export function Google({ children }) {
  return (
    <>
      <a className={`st-btn ${s.wide}`} href={`${API}/google`} onClick={rememberNext}>
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" />
          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
          <path fill="#FBBC05" d="M5.84 14.1A6.6 6.6 0 0 1 5.49 12c0-.73.13-1.44.35-2.1V7.06H2.18A11 11 0 0 0 1 12c0 1.78.43 3.45 1.18 4.94l3.66-2.84z" />
          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.16-3.16C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.3 9.14 5.38 12 5.38z" />
        </svg>
        {children}
      </a>
      <p className={s.or}>or use your email</p>
    </>
  );
}

export { s as formCss };
