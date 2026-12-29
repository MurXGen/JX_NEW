/* Most recently logged symbols, newest first (kept on this device). */
const KEY = "jx-recent-symbols";

export function readRecentSymbols() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "null");
    if (Array.isArray(raw)) return raw.map((s) => String(s).toUpperCase());
  } catch {}
  return [];
}

export function pushRecentSymbol(symbol) {
  const s = String(symbol || "").toUpperCase().trim();
  if (!s) return;
  try {
    localStorage.setItem(KEY, JSON.stringify([s, ...readRecentSymbols().filter((x) => x !== s)].slice(0, 8)));
  } catch {}
}
