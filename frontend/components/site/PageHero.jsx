/* Opening block for every inner page. With `art` it is two columns, without it
   the text is centred. crumbs: [label, href?]. */

import s from "./Page.module.css";

export function Crumbs({ items, left }) {
  return (
    <nav className={`${s.crumbs} ${left ? s.crumbsLeft : ""}`} aria-label="Breadcrumb">
      <ol>{[["Home", "/"], ...items].map(([l, h]) => <li key={l}>{h ? <a href={h}>{l}</a> : <span aria-current="page">{l}</span>}</li>)}</ol>
    </nav>
  );
}

export default function PageHero({ crumbs, title, lead, actions, note, art, children }) {
  return (
    <section className={`${s.hero} ${art ? s.split : ""}`} aria-labelledby="page-title">
      <div className="st-wrap">
        <div className={s.heroText}>
          {crumbs && <Crumbs items={crumbs} />}
          <h1 id="page-title">{title}</h1>
          <p className={s.lead}>{lead}</p>
          {actions && (
            <div className={`st-actions ${s.actions}`}>
              {actions.map(([l, h], i) => <a key={l} className={`st-btn ${i ? "" : "st-btn--gold"}`} href={h}>{l}</a>)}
            </div>
          )}
          {note && <p className={s.note}>{note}</p>}
          {children}
        </div>
        {art && <div className={s.heroArt}>{art}</div>}
      </div>
    </section>
  );
}
