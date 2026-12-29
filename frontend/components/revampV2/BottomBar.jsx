"use client";

/* Phone navigation: four places and Log a trade in the middle. Settings also
   opens the plan, tools, learning, sharing and support. */

import { Globe, History, LayoutGrid, Plus, Settings } from "lucide-react";
import { useSupportBadge } from "./useSupportBadge";
import s from "@/components/app/Shell.module.css";

/* pages reached from Settings keep it lit */
const SETTINGS_GROUP = ["settings", "blogs", "share", "importexport", "tools"];

function Tab({ icon: Icon, label, on, dot, onClick }) {
  return (
    <button type="button" className={s.tab} aria-current={on ? "page" : undefined} onClick={onClick}>
      <i><Icon size={21} aria-hidden="true" />{dot && <span className={s.dot} role="img" aria-label="New reply" />}</i>
      {label}
    </button>
  );
}

export default function BottomBar({ active, onChange, onLogTrade, user }) {
  const { showDot } = useSupportBadge(user?.email);
  return (
    <nav className={`st st-over ${s.bar}`} aria-label="Main navigation">
      <Tab icon={LayoutGrid} label="Home" on={active === "overview"} onClick={() => onChange("overview")} />
      <Tab icon={History} label="Trades" on={active === "trades"} onClick={() => onChange("trades")} />
      <button type="button" className={`st-btn st-btn--gold ${s.add}`} onClick={() => onLogTrade?.()} aria-label="Log a trade"><Plus size={25} aria-hidden="true" /></button>
      <Tab icon={Globe} label="Markets" on={active === "markets"} onClick={() => onChange("markets")} />
      <Tab icon={Settings} label="Settings" on={SETTINGS_GROUP.includes(active)} dot={showDot} onClick={() => onChange("settings")} />
    </nav>
  );
}
