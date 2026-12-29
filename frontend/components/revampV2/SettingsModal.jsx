"use client";

/* Settings on larger screens. Phones get SettingsPanel as a page. */

import Window from "@/components/app/Window";
import s from "@/components/app/Settings.module.css";
import SettingsPanel from "./SettingsPanel";

export default function SettingsModal({ open, onClose, ...panel }) {
  return (
    <Window open={open} onClose={onClose} title="Settings" size="lg" className={s.window}>
      <SettingsPanel {...panel} />
    </Window>
  );
}
