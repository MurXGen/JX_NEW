/* Shell and parts for the free calculators (/tools/*): search tags, hero,
   the calculator card, worked example, glossary, explainer, questions. */

import SiteShell from "@/components/site/SiteShell";
import SiteHead, { SITE_URL, crumbLd, faqLd } from "@/components/site/SiteHead";
import PageHero from "@/components/site/PageHero";
import { Close, Faq, Hl } from "@/components/site/landing/Sections";
import s from "@/components/site/Page.module.css";

export { Field, Seg } from "@/components/site/Field";

/* Inputs on the left, the answer on the right. tone colours the answer side. */
export function Calc({ inputs, tone = "plan", children }) {
  return (
    <div className={s.calc}>
      <div className={s.inputs}>{inputs}</div>
      <div className={s.out} data-tone={tone}>{children}</div>
    </div>
  );
}

export function Big({ label, value }) {
  return <div className={s.big} aria-live="polite"><span>{label}</span><strong className="st-num">{value}</strong></div>;
}

export const Say = ({ children }) => <p className={s.say}>{children}</p>;
export const Warn = ({ children }) => <p className={s.warn} role="status">{children}</p>;

/* rows: [label, value, { sub, tone }] ; empty rows are skipped */
export function Facts({ rows }) {
  return (
    <dl className={s.facts}>
      {rows.filter(Boolean).map(([k, v, o = {}]) => (
        <div key={k}><dt>{k}</dt><dd className="st-num"><span className={o.tone}>{v}</span>{o.sub && <small>{o.sub}</small>}</dd></div>
      ))}
    </dl>
  );
}

/* The formula with the visitor's own numbers in it */
export function WorkedExample({ lines = [], title = "How this number is calculated" }) {
  if (!lines.length) return null;
  return (
    <section className={s.worked}>
      <h2 className={s.workedHead}>{title}</h2>
      <ol>{lines.map((x, i) => <li key={i}>{x}</li>)}</ol>
    </section>
  );
}

export function Glossary({ items = [] }) {
  if (!items.length) return null;
  return (
    <section className={s.worked}>
      <h2 className={s.workedHead}>In plain English</h2>
      <dl className={s.terms}>{items.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl>
    </section>
  );
}

export default function ToolPage({ slug, title, description, keywords = [], h1, intro, faqs = [], explainer = [], related = [], children }) {
  const path = `/tools/${slug}`;
  const appLd = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: title,
    applicationCategory: "FinanceApplication",
    operatingSystem: "Web",
    url: `${SITE_URL}${path}`,
    description,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    publisher: { "@type": "Organization", name: "JournalX", url: SITE_URL },
  };

  return (
    <>
      <SiteHead title={title} desc={description} keywords={keywords.join(", ")} path={path} ld={[appLd, faqLd(faqs), crumbLd([["Tools", "/tools"], [h1, path]])]} />
      <SiteShell>
        <PageHero crumbs={[["Tools", "/tools"], [h1]]} title={h1} lead={intro} />
        <div className={`st-wrap ${s.tool}`}>{children}</div>
        {explainer.length > 0 && (
          <div className="st-sec st-soft">
            <div className="st-wrap">
              <div className={s.prose}>{explainer.map((b) => <section key={b.h}><h2>{b.h}</h2><p>{b.p}</p></section>)}</div>
            </div>
          </div>
        )}
        {faqs.length > 0 && <Faq faqs={faqs} title={<>Common <Hl>questions</Hl></>} />}
        {related.length > 0 && (
          <section className="st-sec st-soft" aria-labelledby="more-title">
            <div className="st-wrap">
              <div className="st-head"><h2 id="more-title">More free calculators</h2></div>
              <div className={s.links}>{related.map((r) => <a key={r.href} href={r.href}>{r.label}</a>)}</div>
            </div>
          </section>
        )}
        <Close
          title={<>Stop calculating <Hl tone="#fff">in your head</Hl></>}
          text="JournalX logs every trade and works out your risk, R-multiples and drawdown for you. Free to start, no card."
          second={["See all features", "/features"]}
        />
      </SiteShell>
    </>
  );
}
