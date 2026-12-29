import Cookies from "js-cookie";

/* Where to go after signing in. `?redirect=` is only followed when it is a page
   of this site, so a crafted link cannot send a new session somewhere else. */

const KEY = "jx-next";

export function safePath(raw) {
  if (!raw || raw[0] !== "/") return null;
  try {
    const u = new URL(raw, window.location.origin);
    const path = u.pathname + u.search + u.hash;
    if (u.origin !== window.location.origin || path.startsWith("//") || /^\/(login|register|forgot-password)\b/.test(path)) return null;
    return path;
  } catch { return null; }
}

export const nextPath = () => safePath(new URLSearchParams(window.location.search).get("redirect"));

/* Sends an expired session to the login page and back here afterwards. /login
   skips itself while the isVerified cookie is set, so that has to go first. */
export function loginAndReturn(router) {
  Cookies.remove("isVerified");
  router.replace(`/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`);
}

/* Google sign-in always returns to /dashboard, which picks the page up again. */
export function rememberNext() {
  try {
    const next = nextPath();
    if (next) sessionStorage.setItem(KEY, next); else sessionStorage.removeItem(KEY);
  } catch { /* private mode */ }
}

export function takeNext() {
  try {
    const next = safePath(sessionStorage.getItem(KEY));
    sessionStorage.removeItem(KEY);
    return next;
  } catch { return null; }
}
