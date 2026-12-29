"use client";

/* App sidebar: journal switcher, Log a trade, grouped navigation and a quiet
   footer (plan, support, theme, profile). Collapsible (persisted). Hidden on
   phones, where the bottom bar takes over. */

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import {
  ChevronsUpDown, LifeBuoy, Moon, PanelLeftClose, PanelLeftOpen, Plus, Settings, Sun, User, Wallet,
} from "lucide-react";
import { useTheme } from "@/utils/theme";
import { useSupportBadge } from "@/components/revampV2/useSupportBadge";
import { TRIAL_DAYS, daysText } from "./planState";
import a from "./AppSidebar.module.css";

const SidebarInstallButton = dynamic(() => import("@/components/pwa/InstallPwa").then((m) => m.SidebarInstallButton), { ssr: false });

const GROUPS = [["overview", "trades"], ["markets", "tools", "blogs"], ["share", "importexport"]];

export default function AppSidebar({
  items = [],
  active,
  onChange,
  accountName,
  onAccountSwitch,
  onLogTrade,
  user,
  onProfile,
  onSupport,
  planCard,
  onUpgrade,
  onManagePlan,
}) {
  const [collapsed, setCollapsed] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const { showDot, markViewed } = useSupportBadge(user?.email);

  useEffect(() => {
    try { setCollapsed(localStorage.getItem("jx-sidebar-collapsed") === "1"); } catch {}
  }, []);
  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    try { localStorage.setItem("jx-sidebar-collapsed", next ? "1" : "0"); } catch {}
  };

  const byId = Object.fromEntries(items.map((i) => [i.id, i]));
  const grouped = GROUPS.map((g) => g.map((id) => byId[id]).filter(Boolean));
  const rest = items.filter((i) => !GROUPS.flat().includes(i.id));
  if (rest.length) grouped.push(rest);

  // when collapsed the label becomes the tooltip and the accessible name
  const named = (label) => (collapsed ? { title: label, "aria-label": label } : {});

  return (
    <aside className={`st st-over ${a.aside}`} data-collapsed={collapsed || undefined} aria-label="Main navigation">
      <div className={a.brand}>
        {!collapsed && <a href="/" className={a.logo} aria-label="JournalX home">Journal<span>X</span></a>}
        <button type="button" className={a.icon} onClick={toggle} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} title={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
          {collapsed ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}
        </button>
      </div>

      {onAccountSwitch && (
        <button type="button" className={a.journal} onClick={onAccountSwitch} title="Switch journal" aria-label={collapsed ? `Journal: ${accountName || "Select journal"}. Switch journal` : undefined}>
          {collapsed ? <Wallet size={19} aria-hidden="true" /> : (
            <>
              <span>
                <small>Journal</small>
                <b>{accountName || "Select journal"}</b>
              </span>
              <ChevronsUpDown size={17} aria-hidden="true" />
            </>
          )}
        </button>
      )}

      {onLogTrade && (
        <button type="button" className={`st-btn st-btn--gold ${a.log}`} onClick={onLogTrade} aria-label="Log a trade" title="Log a trade (L)">
          <Plus size={19} aria-hidden="true" />{!collapsed && "Log a trade"}
        </button>
      )}

      <nav aria-label="Sections" className={a.nav}>
        {grouped.map((g) => (
          <div key={g[0]?.id} className={a.group}>
            {g.map(({ id, label, icon: Icon }) => (
              <button key={id} type="button" className={a.item} aria-current={active === id ? "page" : undefined} onClick={() => onChange(id)} {...named(label)}>
                {Icon && <Icon size={19} aria-hidden="true" />}
                {!collapsed && <span>{label}</span>}
              </button>
            ))}
          </div>
        ))}
      </nav>

      <div className={a.foot}>
        <div className={a.install}><SidebarInstallButton collapsed={collapsed} /></div>
        {planCard && !collapsed && <PlanCard card={planCard} onUpgrade={onUpgrade} onManage={onManagePlan || onUpgrade} />}
        {onSupport && (
          <button type="button" className={a.item} onClick={() => { markViewed(); onSupport(); }} {...named("Support and feedback")}>
            <LifeBuoy size={19} aria-hidden="true" />{!collapsed && <span>Support</span>}
            {showDot && <i className={a.dot} role="img" aria-label="New reply" />}
          </button>
        )}
        <div className={a.me}>
          {user && (
            <button type="button" className={a.profile} onClick={onProfile} title={collapsed ? user.name || "Settings" : "Settings"} aria-label={collapsed ? "Profile and settings" : undefined}>
              {user.avatarUrl ? <img src={user.avatarUrl} alt="" width="34" height="34" /> : <i aria-hidden="true"><User size={18} /></i>}
              {!collapsed && <><span><b>{user.name || "Trader"}</b><small>Settings</small></span><Settings size={17} aria-hidden="true" /></>}
            </button>
          )}
          <button type="button" className={a.icon} onClick={toggleTheme} aria-label={theme === "dark" ? "Switch to light" : "Switch to dark"} title={theme === "dark" ? "Light" : "Dark"}>
            {theme === "dark" ? <Sun size={19} /> : <Moon size={19} />}
          </button>
        </div>
      </div>
    </aside>
  );
}

/* This month's usage on Free, a lapsing Pro plan, or a calm paid state. */
function PlanCard({ card, onUpgrade, onManage }) {
  if (card.kind === "active") {
    const life = card.plan === "lifetime";
    return (
      <div className={a.plan}>
        <b>{life ? "Lifetime plan" : "Pro plan"}</b>
        <p>{life ? "Everything is open, for good." : card.until ? `Paid until ${card.until}.` : "Everything is open."}</p>
        <button type="button" className={a.planBtn} onClick={onManage}>Manage plan</button>
      </div>
    );
  }
  if (card.kind === "trial") {
    return (
      <div className={a.plan} data-tone="gold">
        <b>Pro is free until {card.until}</b>
        <div className={a.bar} role="progressbar" aria-label="Free days left" aria-valuemin={0} aria-valuemax={TRIAL_DAYS} aria-valuenow={Math.min(card.daysLeft, TRIAL_DAYS)}>
          <i style={{ width: `${Math.min(100, (card.daysLeft / TRIAL_DAYS) * 100)}%` }} />
        </div>
        <p>{daysText(card.daysLeft)} left. No card, nothing to cancel.</p>
        <button type="button" className={a.planBtn} data-go="" onClick={onUpgrade}>Keep Pro</button>
      </div>
    );
  }
  const free = card.kind === "free";
  const used = free ? Math.min(card.used, card.limit) : 0;
  const full = free && card.used >= card.limit;
  const title = card.kind === "expired" ? (card.trial ? "Your free week is over" : "Pro has ended")
    : card.kind === "expiring" ? `Pro ends in ${card.daysLeft} day${card.daysLeft === 1 ? "" : "s"}`
    : "Free plan";
  const sub = card.kind === "expired" ? "You are back on Free limits."
    : card.kind === "expiring" ? (card.trial ? "Pick a plan to keep unlimited trades." : "Renew to keep unlimited trades.")
    : full ? `All ${card.limit} trades used. More open on ${card.resets}.`
    : `${used} of ${card.limit} trades used. Resets ${card.resets}.`;
  return (
    <div className={a.plan} data-tone={full || card.kind === "expired" ? "gold" : "none"}>
      <b>{title}</b>
      {free && (
        <div className={a.bar} role="progressbar" aria-label="Trades logged this month" aria-valuemin={0} aria-valuemax={card.limit} aria-valuenow={used}>
          <i style={{ width: `${(used / card.limit) * 100}%` }} />
        </div>
      )}
      <p>{sub}</p>
      <button type="button" className={a.planBtn} data-go="" onClick={onUpgrade}>{free ? "Upgrade to Pro" : card.trial ? "Keep Pro" : "Renew Pro"}</button>
    </div>
  );
}
