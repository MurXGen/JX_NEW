/* Renders the `body` blocks of data/blogs.json: text, headings, quotes, tables,
   JournalX notes, links and three small activities (quiz, poll, checklist). */

import { useState } from "react";
import { Check, X } from "lucide-react";
import { anchor } from "./Contents";
import s from "./Read.module.css";

function Play({ title, prompt, reply, children }) {
  return (
    <div className={s.play}>
      <h3>{title}</h3>
      <p className={s.ask}>{prompt}</p>
      <ul>{children}</ul>
      <div aria-live="polite">{reply && <p className={s.reply}>{reply}</p>}</div>
    </div>
  );
}

function Quiz({ block }) {
  const [pick, setPick] = useState(null);
  const done = pick !== null;
  return (
    <Play title={block.title || "Quick challenge"} prompt={block.prompt} reply={done && <><b>{pick === block.correct ? "Correct." : "Not quite."}</b> {block.explain}</>}>
      {block.options.map((o, i) => {
        const right = done && i === block.correct;
        const wrong = pick === i && !right;
        return (
          <li key={i}><button type="button" disabled={done} data-tone={right ? "win" : wrong ? "loss" : undefined} onClick={() => setPick(i)}>
            {o}{right && <Check size={20} aria-label="Right answer" />}{wrong && <X size={20} aria-label="Your answer" />}
          </button></li>
        );
      })}
    </Play>
  );
}

function Poll({ block }) {
  const [pick, setPick] = useState(null);
  return (
    <Play title={block.title || "Quick poll"} prompt={block.prompt} reply={pick !== null && block.options[pick].response}>
      {block.options.map((o, i) => <li key={i}><button type="button" aria-pressed={pick === i} data-tone={pick === i ? "gold" : undefined} onClick={() => setPick(i)}>{o.label}</button></li>)}
    </Play>
  );
}

function Checklist({ block }) {
  const [on, setOn] = useState([]);
  const n = on.length;
  const band = [...(block.bands || [])].sort((a, b) => a.min - b.min).filter((b) => n >= b.min).pop();
  return (
    <Play title={block.title || "Score yourself"} prompt={block.prompt} reply={<><b className="st-num">{n} of {block.items.length}.</b> {band?.text}</>}>
      {block.items.map((x, i) => {
        const has = on.includes(i);
        return <li key={i}><button type="button" aria-pressed={has} data-tone={has ? "win" : undefined} onClick={() => setOn(has ? on.filter((k) => k !== i) : [...on, i])}>{x}{has && <Check size={20} aria-hidden="true" />}</button></li>;
      })}
    </Play>
  );
}

const PLAY = { poll: Poll, checklist: Checklist, quiz: Quiz };

function Table({ headers = [], rows = [] }) {
  return (
    <div className={s.scroll} tabIndex={0} role="region" aria-label={`Table: ${headers.filter(Boolean).join(", ") || "details"}`}>
      <table>
        {headers.length > 0 && <thead><tr>{headers.map((h, i) => (h ? <th key={i} scope="col">{h}</th> : <td key={i} />))}</tr></thead>}
        <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => (j ? <td key={j}>{c}</td> : <th key={j} scope="row">{c}</th>))}</tr>)}</tbody>
      </table>
    </div>
  );
}

export default function ArticleBody({ body }) {
  return body.map((b, i) => {
    if (b.type === "activity") { const P = PLAY[b.kind] || Quiz; return <P key={i} block={b} />; }
    if (b.type === "table") return <Table key={i} headers={b.headers} rows={b.rows} />;
    if (!b.text) return null;
    if (b.type === "h2") return <h2 key={i} id={anchor(b.text)}>{b.text}</h2>;
    if (b.type === "quote") return <blockquote key={i} className={s.quote}>{b.text}</blockquote>;
    if (b.type === "usecase") return <div key={i} className={s.box} data-tone="win"><b>How JournalX helps</b><p>{b.text}</p></div>;
    if (b.type === "why") return <div key={i} className={s.box} data-tone="gold"><b>Why JournalX is different</b><p>{b.text}</p></div>;
    if (b.type === "cta") return <div key={i} className={`${s.box} ${s.jumpTo}`} data-tone="plan"><span>{b.text}</span><a className="st-btn" href={b.href}>{b.label || "Open"}</a></div>;
    return <p key={i}>{b.text}</p>;
  });
}
