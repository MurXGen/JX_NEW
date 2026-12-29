/* Shared layout for the five legal pages: contents beside readable text. */

import SiteShell from "@/components/site/SiteShell";
import SiteHead, { crumbLd } from "@/components/site/SiteHead";
import { Crumbs } from "@/components/site/PageHero";
import Contents, { anchor } from "@/components/site/Contents";
import s from "@/components/site/Read.module.css";

export default function LegalLayout({ title, path, description, updated, intro, sections = [] }) {
  return (
    <>
      <SiteHead title={`${title} | JournalX`} desc={description} path={path} ld={[crumbLd([[title, path]])]} />
      <SiteShell>
        <header className={s.head}>
          <div className="st-wrap">
            <Crumbs items={[[title]]} left />
            <h1>{title}</h1>
            {intro && <p className={s.lead}>{intro}</p>}
            <div className={s.byline}><span>Last updated: {updated}</span></div>
          </div>
        </header>
        <div className="st-wrap">
          <div className={s.cols}>
            <Contents items={sections.map((x) => x.h)} />
            <div className={s.text}>
              {sections.map((x) => (
                <section key={x.h} aria-labelledby={anchor(x.h)}>
                  <h2 id={anchor(x.h)}>{x.h}</h2>
                  {x.body.map((p, i) => (Array.isArray(p) ? <ul key={i} className={s.dots}>{p.map((li, j) => <li key={j}>{li}</li>)}</ul> : <p key={i}>{p}</p>))}
                </section>
              ))}
              <p className={s.box} data-tone="gold">Questions about this policy? Write to <a className="st-link" href="mailto:officialjournalx@gmail.com">officialjournalx@gmail.com</a>.</p>
            </div>
          </div>
        </div>
      </SiteShell>
    </>
  );
}
