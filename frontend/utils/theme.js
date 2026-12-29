/* One place for the light / dark choice. White is the default; dark only
   applies once someone picks it. `data-theme` drives the older dashboard
   styles, `data-site-theme` the new design (styles/site.css). The same rule
   runs before first paint in pages/_document.js. */
import { useEffect, useState } from "react";

export const EVENT = "jx-theme";

export function getTheme() {
  try { return localStorage.getItem("theme") === "dark" ? "dark" : "light"; } catch { return "light"; }
}

/* the colour of the phone's status bar and the installed app's title bar */
export function paintBrowserBar() {
  const dark = document.documentElement.getAttribute("data-theme") === "dark";
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => { m.content = dark ? "#262624" : "#ffffff"; });
}

export function applyTheme(next) {
  const root = document.documentElement;
  root.setAttribute("data-theme", next);
  root.setAttribute("data-site-theme", next);
  document.body.setAttribute("data-theme", next);
  root.classList.toggle("dark", next === "dark");
  root.classList.toggle("light", next === "light");
  paintBrowserBar();
  try { localStorage.setItem("theme", next); } catch { /* private mode */ }
  window.dispatchEvent(new Event(EVENT));
}

/* Every toggle on the page stays in step, whichever one was pressed. */
export function useTheme() {
  const [theme, setTheme] = useState("light");
  useEffect(() => {
    const read = () => setTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light");
    read();
    window.addEventListener(EVENT, read);
    return () => window.removeEventListener(EVENT, read);
  }, []);
  return { theme, toggleTheme: () => applyTheme(theme === "dark" ? "light" : "dark") };
}
