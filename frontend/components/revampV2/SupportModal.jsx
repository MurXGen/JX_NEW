"use client";

/* Support & feedback modal.
   ───────────────────────────────────────────────────────────────────
   Submissions are sent to a Google Form, which writes rows to the
   linked Google Sheet. Google Forms don't allow reading the response
   cross-origin, so we POST with mode:"no-cors" (fire-and-forget), the
   request still lands in the sheet.

   ▶ TO WIRE THIS UP, fill in the config below:
     1. Create your Google Form with these questions (any types are fine):
          • Category        (short answer / multiple choice)
          • Message         (paragraph)
          • Email           (short answer)
          • Name            (short answer)
          • Plan            (short answer)
     2. Open the form → ⋮ → "Get pre-filled link", fill dummy values,
        copy the link. Each field shows as entry.XXXXXXX=value.
     3. Paste the form's POST URL and each entry ID below.

   The POST URL looks like:
     https://docs.google.com/forms/d/e/<LONG_ID>/formResponse
   ─────────────────────────────────────────────────────────────────── */
const GOOGLE_FORM = {
  actionUrl:
    "https://docs.google.com/forms/d/e/1FAIpQLSeosaJAbSxvkpXbhiiw-Dm9QOYS0BfYN5hygLiH2IMq1cApKw/formResponse",
  // Mapped in the order the entries appear in the pre-fill URL, matching the
  // suggested question order: Category, Message, Email, Name, Plan.
  entries: {
    category: "entry.328676108",
    message: "entry.1405331720",
    email: "entry.1963206462",
    name: "entry.191488008",
    plan: "entry.1950424137",
  },
};

import { useState, useEffect, useCallback } from "react";
import Window from "@/components/app/Window";
import { Choice } from "@/components/app/LogParts";
import v from "@/components/app/TradeWindows.module.css";
import c from "@/components/app/Settings.module.css";
import { responsesSignature, SUPPORT_LS_KEY, SUPPORT_VIEWS_TO_DISMISS } from "./useSupportBadge";

/* what it is about (as stored in the sheet), the words on screen, a colour,
   and what helps us answer */
const CATEGORIES = [
  ["Support", "I need help", "plan", "What are you trying to do, and where are you stuck?"],
  ["Bug report", "Something is broken", "loss", "What happened, what did you expect, and how can we make it happen again?"],
  ["Feature request", "I have an idea", "violet", "What would you like to do, and how would it help your trading?"],
  ["Feedback", "Feedback", "win", "What do you like, and what would make JournalX better for you?"],
  ["Other", "Something else", "peach", "Tell us what is on your mind."],
];

// the support sheet, published to the web as CSV (read directly in the browser)
const SHEET_CSV =
  "https://docs.google.com/spreadsheets/d/e/2PACX-1vTbYjCOa_wP4sOeuqHLEWvU_caNxc1CwPBt2ssjEKcHwCKvZwqycSw5vSImh-mYnHlu6c7oaxS6RwP5/pub?output=csv";

/* tiny CSV parser (quotes, escaped quotes, embedded commas/newlines) */
function parseCsv(text) {
  const rows = [];
  let row = [], field = "", inQ = false;
  const s = String(text || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inQ) {
      if (c === '"') { if (s[i + 1] === '"') { field += '"'; i++; } else inQ = false; }
      else field += c;
    } else if (c === '"') inQ = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n") { row.push(field); field = ""; rows.push(row); row = []; }
    else field += c;
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((c) => String(c).trim() !== ""));
}
const idxOf = (headers, ...keys) => headers.findIndex((h) => keys.some((k) => h.includes(k)));

/* read the user's tickets, show their message and our reply (if any).
   The "Responses" column holds the team's reply; empty = still pending. */
function ticketsForUser(csv, email) {
  const rows = parseCsv(csv);
  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => String(h).trim().toLowerCase());
  const iEmail = idxOf(headers, "email");
  let iMsg = headers.findIndex((h) => h.includes("support message"));
  if (iMsg === -1) iMsg = idxOf(headers, "message");
  const iResp = idxOf(headers, "response", "resolution", "reply");
  const iCat = idxOf(headers, "category");
  const iTime = idxOf(headers, "timestamp", "date");
  const me = String(email || "").trim().toLowerCase();
  const out = [];
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    const rEmail = iEmail >= 0 ? String(row[iEmail] || "").trim().toLowerCase() : "";
    if (!me || rEmail !== me) continue;
    out.push({
      category: iCat >= 0 ? String(row[iCat] || "").trim() : "",
      message: iMsg >= 0 ? String(row[iMsg] || "").trim() : "",
      response: iResp >= 0 ? String(row[iResp] || "").trim() : "",
      date: iTime >= 0 ? String(row[iTime] || "").trim() : "",
    });
  }
  return out.reverse(); // newest first
}

export default function SupportModal({ open, onClose, user, plan = "free" }) {
  const [category, setCategory] = useState("Support");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState("idle"); // idle | sending | done | error
  const [tickets, setTickets] = useState([]);
  const [loadingTickets, setLoadingTickets] = useState(false);
  // once a user has viewed the modal enough times, hide answered tickets too
  const [hideAnswered, setHideAnswered] = useState(false);
  const [tab, setTab] = useState("new"); // new | history

  const configured = Boolean(GOOGLE_FORM.actionUrl && GOOGLE_FORM.entries.message);

  // load the user's open (unresolved) tickets from the support sheet
  const loadTickets = useCallback(async () => {
    if (!user?.email) { setTickets([]); return; }
    setLoadingTickets(true);
    try {
      // cache-bust so freshly-answered tickets drop off promptly
      const r = await fetch(`${SHEET_CSV}&t=${Date.now()}`);
      const csv = await r.text();
      const data = ticketsForUser(csv, user.email);
      setTickets(data);
      // if the user has already viewed these responses enough times, hide them
      const sig = responsesSignature(data.filter((t) => t.response).map((t) => t.response));
      let seenEnough = false;
      try {
        const st = JSON.parse(localStorage.getItem(SUPPORT_LS_KEY) || "{}");
        seenEnough = st.sig === sig && (st.views || 0) > SUPPORT_VIEWS_TO_DISMISS;
      } catch {}
      setHideAnswered(seenEnough);
    } catch {
      setTickets([]);
    } finally {
      setLoadingTickets(false);
    }
  }, [user?.email]);

  useEffect(() => {
    if (open) loadTickets();
  }, [open, loadTickets]);

  const reset = () => {
    setCategory("Support");
    setMessage("");
    setStatus("idle");
    setTab("new");
  };

  const close = () => {
    if (status === "sending") return;
    onClose();
    // let the exit animation play before clearing
    setTimeout(reset, 250);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!message.trim()) return;
    setStatus("sending");

    try {
      if (configured) {
        const fd = new FormData();
        const { entries } = GOOGLE_FORM;
        if (entries.category) fd.append(entries.category, category);
        if (entries.message) fd.append(entries.message, message.trim());
        if (entries.email) fd.append(entries.email, user?.email || "");
        if (entries.name) fd.append(entries.name, user?.name || "");
        if (entries.plan) fd.append(entries.plan, plan);

        await fetch(GOOGLE_FORM.actionUrl, {
          method: "POST",
          mode: "no-cors",
          body: fd,
        });
      } else {
        // Not yet configured, fall back to opening the user's mail client
        // so feedback isn't silently lost.
        const subject = encodeURIComponent(`[${category}] JournalX feedback`);
        const body = encodeURIComponent(
          `${message.trim()}\n\n, \nFrom: ${user?.name || ""} <${user?.email || ""}>\nPlan: ${plan}`,
        );
        window.open(`mailto:officialjournalx@gmail.com?subject=${subject}&body=${body}`, "_blank");
      }
      setStatus("done");
      // the Form → Sheet write takes a moment to land; refresh the list shortly
      setTimeout(loadTickets, 4000);
    } catch {
      setStatus("error");
    }
  };

  const visibleTickets = hideAnswered ? tickets.filter((t) => !t.response) : tickets;
  const [, , , hint] = CATEGORIES.find(([id]) => id === category);
  const sending = status === "sending";

  // ⌘/Ctrl + Enter sends from anywhere in the form
  const onKey = (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && tab === "new" && message.trim() && !sending) submit(e);
  };
  if (status === "done") {
    return (
      <Window
        open={open} onClose={close} size="sm" title="Message sent"
        foot={(
          <>
            <button type="button" className={`st-link ${c.plain}`} onClick={() => { setMessage(""); setStatus("idle"); setTab("history"); }}>See my messages</button>
            <span className={v.gap} />
            <button type="button" className="st-btn st-btn--sm st-btn--gold" onClick={close}>Done</button>
          </>
        )}
      >
        <p>Thank you. Our answer will show up here under My messages{user?.email ? ` and go to ${user.email}` : ""}.</p>
      </Window>
    );
  }

  return (
    <Window
      open={open} onClose={close} busy={sending} title="Support" sub="Ask, report or suggest." focus="#sup-msg"
      foot={tab === "new" ? (
        <>
          <span className={c.hint}>{user?.email ? `We reply to ${user.email}` : "We reply by email"}</span>
          <span className={v.gap} />
          <button type="submit" form="sup-form" className="st-btn st-btn--sm st-btn--gold" disabled={!message.trim() || sending}>{sending ? "Sending…" : "Send"}</button>
        </>
      ) : null}
    >
      <div className={c.sec} onKeyDown={onKey}>
        <Choice label="Support" value={tab} onChange={setTab} options={[["new", "New message", "gold"], ["history", `My messages${visibleTickets.length ? ` (${visibleTickets.length})` : ""}`, "gold"]]} />

        {tab === "new" ? (
          <form id="sup-form" onSubmit={submit} className={c.sec}>
            <div className={c.chips} role="group" aria-label="What is it about?">
              {CATEGORIES.map(([id, label, tint]) => <button key={id} type="button" data-tone={tint} aria-pressed={category === id} onClick={() => setCategory(id)}>{label}</button>)}
            </div>
            <div className={c.group}>
              <label htmlFor="sup-msg">{hint}</label>
              <textarea id="sup-msg" className={c.area} value={message} onChange={(e) => setMessage(e.target.value)} rows={6} maxLength={2000} />
              {message.length > 1800 && <p className={c.hint}>{2000 - message.length} characters left</p>}
            </div>
            {status === "error" && <p className={c.bad} role="alert">That did not send. Try again, or write to officialjournalx@gmail.com.</p>}
          </form>
        ) : loadingTickets && !visibleTickets.length ? (
          <p>Loading your messages</p>
        ) : !visibleTickets.length ? (
          <div className={c.none}><b>No messages yet</b><p>What you send shows up here, with our answer.</p></div>
        ) : (
          <ul className={c.msgs}>
            {visibleTickets.map((t, i) => (
              <li key={i} data-tone={t.response ? "win" : "none"}>
                <div><span>{[CATEGORIES.find(([id]) => id === t.category)?.[1] || t.category, t.date].filter(Boolean).join(", ")}</span><b>{t.response ? "Answered" : "Waiting for us"}</b></div>
                <p>{t.message}</p>
                {t.response && <div className={c.reply}><b>JournalX</b><p>{t.response}</p></div>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Window>
  );
}
