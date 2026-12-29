/* Shared plan config, used by the public /pricing page and the in-dashboard
   Upgrade panel so prices/features never drift between them. */

export const monthlyPriceId = process.env.NEXT_PUBLIC_PADDLE_MONTHLY_PRICE_ID;
export const yearlyPriceId = process.env.NEXT_PUBLIC_PADDLE_YEARLY_PRICE_ID;
export const lifetimePriceId = process.env.NEXT_PUBLIC_PADDLE_LIFETIME_PRICE_ID;

export const PLANS_FEATURES = {
  free: [
    { text: "20 trades / month" },
    { text: "1 journal" },
    { text: "4 screenshots per trade · 10MB" },
    { text: "Chart logging · 5 / month" },
    { text: "Basic charts · 30-day history" },
  ],
  pro: [
    { text: "Unlimited trades" },
    { text: "Unlimited chart logging" },
    { text: "Advanced analytics" },
    { text: "3 accounts" },
    { text: "Full trade history" },
  ],
  lifetime: [
    { text: "Lifetime updates" },
    { text: "Unlimited chart logging" },
    { text: "All Pro features" },
    { text: "Priority support" },
    { text: "Early beta access" },
  ],
};

/* Display prices per currency. Amounts sent to Paddle/crypto are the same
   regardless (USD-denominated); only the displayed label changes. */
export const PRICE_LABELS = {
  USD: { free: "$0", monthly: "$3.49", yearly: "$29.99", lifetime: "$99" },
  INR: { free: "₹0", monthly: "₹149", yearly: "₹1,499", lifetime: "₹7,999" },
};

export const priceNum = (p) => Number(String(p).replace(/[^\d.]/g, ""));

/* What yearly really saves over twelve months, from the prices shown. It is not
   the same in every currency. */
export const yearlySaving = (plans) => Math.round((1 - priceNum(plans.yearly.price) / (priceNum(plans.monthly.price) * 12)) * 100);

export const perMonth = (plans, key) => `${plans[key].price.replace(/[\d.,\s]/g, "")}${(priceNum(plans[key].price) / 12).toFixed(2)}`;

/* Quick, synchronous best-guess from the browser locale/timezone. Used for
   the very first client render so prices appear instantly, before the more
   accurate IP lookup resolves. Also the offline fallback. */
export const getUserCurrency = () => {
  if (typeof window === "undefined") return "USD";
  const locale = navigator.language || "";
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  if (locale.startsWith("en-IN")) return "INR";
  if (timeZone.includes("Asia/Calcutta") || timeZone.includes("Asia/Kolkata")) return "INR";
  return "USD";
};

/* Accurate location-based currency: looks up the visitor's country by IP and
   returns INR for India, USD for everywhere else. Falls back to the
   locale/timezone guess if the lookup fails or is blocked. Always wrapped in
   try/catch so pricing never breaks if the geo service is unavailable. */
export async function detectCurrencyByIP() {
  if (typeof window === "undefined") return "USD";

  const fetchCountry = async (url, pick) => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4000);
    try {
      const res = await fetch(url, { signal: ctrl.signal });
      if (!res.ok) return "";
      const data = await res.json();
      return String(pick(data) || "").toUpperCase();
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    // primary provider
    let cc = await fetchCountry("https://ipapi.co/json/", (d) => d.country_code || d.country);
    // fallback provider if the first returns nothing
    if (!cc) cc = await fetchCountry("https://ipwho.is/", (d) => d.country_code);
    if (cc) return cc === "IN" || cc === "IND" ? "INR" : "USD";
  } catch {
    /* network blocked / aborted, fall through to heuristic */
  }
  return getUserCurrency();
}

/* Visitor's ISO-2 country code by IP (e.g. "IN", "US"). Used to pre-fill the
   Paddle checkout so logged-in users don't re-enter their country. Returns ""
   if it can't be determined (checkout just asks, as before). */
export async function detectCountryByIP() {
  if (typeof window === "undefined") return "";
  const fetchCC = async (url, pick) => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2500);
    try {
      const res = await fetch(url, { signal: ctrl.signal });
      if (!res.ok) return "";
      const data = await res.json();
      return String(pick(data) || "").toUpperCase().slice(0, 2);
    } catch {
      return "";
    } finally {
      clearTimeout(timer);
    }
  };
  let cc = await fetchCC("https://ipapi.co/json/", (d) => d.country_code || d.country);
  if (!cc) cc = await fetchCC("https://ipwho.is/", (d) => d.country_code);
  return cc || "";
}

/* Build the plan config for a given currency. Defaults to USD so SSR and the
   first client render match (avoids hydration mismatch). */
export function buildPlansConfig(currency = "USD") {
  const label = PRICE_LABELS[currency] || PRICE_LABELS.USD;
  const saving = `${yearlySaving({ monthly: { price: label.monthly }, yearly: { price: label.yearly } })}%`;
  return {
    free: { title: "Free", price: label.free, amount: "0", currency, period: "monthly", planName: "Pro", tagline: "Flexible monthly access", popular: false, paddlePriceId: monthlyPriceId },
    monthly: { title: "Pro Monthly", price: label.monthly, amount: "3.49", currency, period: "monthly", planName: "Pro", tagline: "Flexible monthly access", popular: false, paddlePriceId: monthlyPriceId },
    yearly: { title: "Pro Yearly", price: label.yearly, amount: "29.99", currency, period: "yearly", planName: "Pro", tagline: `Save ${saving}`, popular: true, savings: saving, paddlePriceId: yearlyPriceId },
    lifetime: { title: "Lifetime", price: label.lifetime, amount: "99", currency, period: "lifetime", planName: "Lifetime", tagline: "One payment, forever access", popular: false, value: "Best value", paddlePriceId: lifetimePriceId },
  };
}

export const PLANS_CONFIG = buildPlansConfig("USD");
