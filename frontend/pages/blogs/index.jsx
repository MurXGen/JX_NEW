/* /blogs: three lead articles, then every guide as a filterable list. All links
   are in the server HTML; the 1.5 MB article file stays on the server. */

import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import SiteShell from "@/components/site/SiteShell";
import SiteHead, { crumbLd } from "@/components/site/SiteHead";
import PageHero from "@/components/site/PageHero";
import { Close } from "@/components/site/landing/Sections";
import { blogListJsonLd, fmtDate, getAllPosts, getCategories, getFeaturedPost } from "@/utils/blogs";
import s from "@/components/site/Read.module.css";

const TITLE = "Trading Journal Blog, Funded Trading, Psychology & Risk | JournalX";
const DESC =
  "Trading journal guides on funded & prop firm trading, psychology, risk and strategy from JournalX, learn to protect your account and build a measurable, data-backed edge.";
const KEYWORDS =
  "trading journal blog, funded trader tips, prop firm trading, how to pass a funded account challenge, trailing drawdown, trading psychology, risk management, revenge trading, trade journaling, FTMO journal";

const TONES = { Strategy: "gold", Risk: "loss", Psychology: "plan", Journaling: "gold", Markets: "plan", Funded: "win" };

export async function getStaticProps() {
  const all = getAllPosts();
  const first = getFeaturedPost();
  const top = [first, ...all.filter((p) => p.slug !== first.slug).slice(0, 2)]
    .map((p) => ({ slug: p.slug, title: p.title, category: p.category, minutes: p.minutes, date: p.date, when: fmtDate(p.date), excerpt: p.excerpt }));
  const posts = all.map((p) => ({ slug: p.slug, title: p.title, category: p.category, minutes: p.minutes, tags: (p.tags || []).join(" ") }));
  return { props: { top, posts, categories: getCategories(), listLd: blogListJsonLd() }, revalidate: 1800 };
}

export default function BlogIndex({ top, posts, categories, listLd }) {
  const [cat, setCat] = useState("All");
  const [q, setQ] = useState("");
  useEffect(() => {
    const c = new URLSearchParams(window.location.search).get("category");
    if (categories.includes(c)) setCat(c);
  }, [categories]);

  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const filtered = cat !== "All" || words.length > 0;
  const skip = filtered ? [] : top.map((p) => p.slug);
  const list = posts.filter((p) => !skip.includes(p.slug) && (cat === "All" || p.category === cat)
    && words.every((w) => `${p.title} ${p.category} ${p.tags}`.toLowerCase().includes(w)));

  return (
    <>
      <SiteHead title={TITLE} shareTitle="JournalX Blog, Funded trading, psychology & journaling guides" desc={DESC} keywords={KEYWORDS} path="/blogs" ld={[listLd, crumbLd([["Blog", "/blogs"]])]} />
      <SiteShell>
        <PageHero
          crumbs={[["Blog"]]}
          title="The JournalX trading journal blog"
          lead="Lessons on strategy, risk, trading psychology and journaling across forex, futures, stocks and crypto, and how to turn each one into a measurable edge."
        />
        <div className="st-wrap" style={{ paddingBottom: "clamp(64px, 8vw, 112px)" }}>
          <div className={s.tools}>
            <div className={s.cats} role="group" aria-label="Topic">
              {categories.map((c) => <button key={c} type="button" aria-pressed={cat === c} onClick={() => setCat(c)}>{c}</button>)}
            </div>
            <div className={s.search}>
              <Search size={20} aria-hidden="true" />
              <input className={s.find} type="search" aria-label="Search guides" placeholder="Search guides" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
          </div>
          {!filtered && (
            <ul className={s.top}>
              {top.map((p) => (
                <li key={p.slug}><a href={`/blogs/${p.slug}`} data-tone={TONES[p.category] || "gold"}>
                  <span className={s.meta}>{p.category}</span>
                  <h2>{p.title}</h2>
                  <p>{p.excerpt}</p>
                  <span className={s.meta}><time dateTime={p.date}>{p.when}</time>, {p.minutes} min read</span>
                </a></li>
              ))}
            </ul>
          )}
          <div className={s.listHead}>
            <h2>{cat === "All" ? (words.length ? "Matching guides" : "All guides") : `${cat} guides`}</h2>
            <span aria-live="polite">{list.length} {list.length === 1 ? "guide" : "guides"}</span>
          </div>
          {list.length > 0 ? (
            <ul className={s.rows}>
              {list.map((p) => <li key={p.slug}><a href={`/blogs/${p.slug}`}><span className={s.meta}>{p.category}, {p.minutes} min read</span><h3>{p.title}</h3></a></li>)}
            </ul>
          ) : (
            <p>No guide matches that. <button type="button" className="st-btn st-btn--sm" onClick={() => { setQ(""); setCat("All"); }}>Show all guides</button></p>
          )}
        </div>
        <Close />
      </SiteShell>
    </>
  );
}
BlogIndex.site = true;
