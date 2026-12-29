/* Self-hosted at build time by next/font: no request to Google, and a
   metric-matched fallback so text does not shift when the font arrives. */
import { Funnel_Display, Funnel_Sans, Kalam } from "next/font/google";

const display = Funnel_Display({ subsets: ["latin"], variable: "--font-display", display: "swap" });
const sans = Funnel_Sans({ subsets: ["latin"], variable: "--font-sans", display: "swap" });

export const siteFonts = `${display.variable} ${sans.variable}`;

/* Handwriting, only for diary entries. Not preloaded: it never blocks the hero. */
const hand = Kalam({ subsets: ["latin"], weight: "400", variable: "--font-hand", display: "swap", preload: false });

export const diaryFont = hand.variable;
