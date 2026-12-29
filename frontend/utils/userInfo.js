/* Shared, throttled user-info fetcher.

   The dashboard and DataContext both need /api/auth/user-info on load, and
   effects can re-run on navigation, which used to fire the request many times.
   This caches the response for a short TTL, de-dupes concurrent calls, and caps
   the number of real network hits per page session so the endpoint is called at
   most a few times. Pass { force: true } after a known change (e.g. profile
   save or subscription activation) to bypass the cache. */

import axios from "axios";

const API_BASE = process.env.NEXT_PUBLIC_API_URL;
const TTL_MS = 60_000; // reuse a fresh result for 60s
const MAX_CALLS = 3; // hard cap on real network hits per page session

let cache = { res: null, at: 0 };
let inflight = null;
let calls = 0;

/* The dashboard's HTML starts this request before any script has loaded (see
   EARLY_USER_INFO). The first call here picks that answer up. */
const EARLY = "__jxUserInfo";
export const EARLY_USER_INFO = `(function(){try{
if(!/(^|; )isVerified=yes/.test(document.cookie)&&!/[?&]isVerified=yes/.test(location.search))return;
if(Date.now()-Number(localStorage.getItem("jx-userinfo-at")||0)<60000)return;
var p=window.${EARLY}=fetch(${JSON.stringify(`${API_BASE}/api/auth/user-info`)},{credentials:"include"}).then(function(r){return r.json().then(function(d){return{status:r.status,data:d}})});p.catch(function(){});
}catch(e){}})();`;

const request = () => axios.get(`${API_BASE}/api/auth/user-info`, { withCredentials: true });
function firstRequest() {
  const early = typeof window !== "undefined" && window[EARLY];
  if (!early) return request();
  delete window[EARLY];
  return early.then(
    (res) => {
      if (res.status < 400) return res;
      throw Object.assign(new Error(`Request failed with status code ${res.status}`), { response: res });
    },
    request, // the early one never got an answer: ask the usual way
  );
}

export async function fetchUserInfo({ force = false } = {}) {
  const now = Date.now();

  // fresh cache → reuse
  if (!force && cache.res && now - cache.at < TTL_MS) return cache.res;
  // a request is already on the wire → share it
  if (inflight) return inflight;
  // hit the cap → serve whatever we last got rather than calling again
  if (!force && calls >= MAX_CALLS && cache.res) return cache.res;

  calls += 1;
  inflight = (force ? request() : firstRequest())
    .then((res) => {
      cache = { res, at: Date.now() };
      return res;
    })
    .finally(() => {
      inflight = null;
    });

  return inflight;
}

/* Call after login/logout or a deliberate change so the next read is fresh. */
export function resetUserInfoCache() {
  cache = { res: null, at: 0 };
  calls = 0;
  inflight = null;
}
