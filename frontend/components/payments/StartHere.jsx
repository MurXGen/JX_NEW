/* Right after Pro switches on: the three things it opens, each one tap away. */
import { ArrowUpRight, BookOpen, History, RefreshCw } from "lucide-react";
import { markJustUpgraded } from "@/components/app/celebrate";
import s from "./Pay.module.css";

const LINKS = [
  ["/dashboard?view=settings&settings=integrations", "Connect Binance or Bybit", "Your trades come in by themselves", RefreshCw, "gold"],
  ["/create-account", "Add another journal", "One for each account you trade", BookOpen, "violet"],
  ["/dashboard?view=trades", "Open your full history", "Nothing is hidden after 30 days now", History, "plan"],
];

export default function StartHere({ plan }) {
  return (
    <ul className={s.next} aria-label="Good first steps">
      {LINKS.map(([href, title, text, Icon, tone]) => (
        <li key={href}>
          <a href={href} data-tone={tone} onClick={() => markJustUpgraded(plan)}>
            <i><Icon size={20} aria-hidden="true" /></i>
            <span><b>{title}</b><small>{text}</small></span>
            <ArrowUpRight size={18} aria-hidden="true" />
          </a>
        </li>
      ))}
    </ul>
  );
}
