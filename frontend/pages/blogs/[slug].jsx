/* /blogs/[slug]: one article. Everything that needs data/blogs.json (1.5 MB)
   runs in getStaticProps, so readers only download the article they opened. */

import { useState } from "react";
import Head from "next/head";
import { Plus } from "lucide-react";
import SiteShell from "@/components/site/SiteShell";
import SiteHead, { SITE_URL, crumbLd, faqLd } from "@/components/site/SiteHead";
import { Crumbs } from "@/components/site/PageHero";
import Contents from "@/components/site/Contents";
import ArticleBody from "@/components/site/ArticleBody";
import { Close, Hl } from "@/components/site/landing/Sections";
import { articleJsonLd, fmtDate, getAllPosts, getAuthor, getPostBySlug, getRelatedPosts } from "@/utils/blogs";
import s from "@/components/site/Read.module.css";

export async function getStaticPaths() {
  return {
    paths: getAllPosts().map((p) => ({ params: { slug: p.slug } })),
    // "blocking" so a newly-added post resolves on first request instead of
    // 404-ing when it isn't in the pre-rendered path list yet (daily blog).
    fallback: "blocking",
  };
}

export async function getStaticProps({ params }) {
  const p = getPostBySlug(params.slug);
  if (!p) return { notFound: true };
  const post = {
    slug: p.slug, title: p.title, category: p.category, minutes: p.minutes, date: p.date, when: fmtDate(p.date),
    metaTitle: p.metaTitle || "", desc: p.metaDescription || p.excerpt || "", keywords: (p.keywords || []).join(", "),
    tags: p.tags || [], body: p.body, faqs: p.faqs || [], reviews: p.reviews || [], author: getAuthor(p).name,
  };
  const related = getRelatedPosts(p.slug, 4).map((r) => ({ slug: r.slug, title: r.title, category: r.category, minutes: r.minutes }));
  // re-generate periodically so new posts appear without a full rebuild
  return { props: { post, related, articleLd: articleJsonLd(p) }, revalidate: 1800 };
}

const reviewsLd = (post) => ({
  "@context": "https://schema.org",
  "@type": "ItemList",
  name: post.title,
  itemListElement: post.reviews.map((rv, i) => ({
    "@type": "ListItem",
    position: i + 1,
    item: {
      "@type": "Review",
      name: `${rv.name}, editorial review`,
      itemReviewed: { "@type": "SoftwareApplication", name: rv.name, applicationCategory: "FinanceApplication", operatingSystem: "Web" },
      reviewRating: { "@type": "Rating", ratingValue: rv.rating, bestRating: 5, worstRating: 1 },
      author: { "@type": "Organization", name: "JournalX" },
      reviewBody: rv.note || "",
    },
  })),
});

export default function BlogPost({ post, related, articleLd }) {
  const [copied, setCopied] = useState(false);
  const path = `/blogs/${post.slug}`;
  const inCategory = `/blogs?category=${encodeURIComponent(post.category)}`;
  const headings = post.body.filter((b) => b.type === "h2").map((b) => b.text);
  if (post.faqs.length) headings.push("Frequently asked questions");

  const share = async () => {
    const url = `${SITE_URL}${path}`;
    try {
      if (navigator.share) { await navigator.share({ title: post.title, url }); return; }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { /* closed the share sheet */ }
  };

  const ld = [articleLd, crumbLd([["Blog", "/blogs"], [post.category, inCategory], [post.title, path]])];
  if (post.faqs.length) ld.push(faqLd(post.faqs.map((f) => [f.q, f.a])));
  if (post.reviews.length) ld.push(reviewsLd(post));

  return (
    <>
      <SiteHead title={post.metaTitle || `${post.title}, JournalX`} shareTitle={post.metaTitle || post.title} desc={post.desc} keywords={post.keywords} path={path} type="article" ld={ld} />
      <Head>
        <meta name="author" content={post.author} />
        <meta property="article:published_time" content={post.date} />
        <meta property="article:author" content={post.author} />
        <meta property="article:section" content={post.category} />
      </Head>
      <SiteShell>
        <article>
          <header className={s.head}>
            <div className="st-wrap">
              <Crumbs items={[["Blog", "/blogs"], [post.category, inCategory]]} left />
              <h1>{post.title}</h1>
              <p className={s.lead}>{post.desc}</p>
              <div className={s.byline}>
                <span>By <b>{post.author}</b></span>
                <time dateTime={post.date}>{post.when}</time>
                <span>{post.minutes} min read</span>
                <button type="button" className="st-btn st-btn--sm" onClick={share} aria-live="polite">{copied ? "Link copied" : "Share"}</button>
              </div>
            </div>
          </header>
          <div className="st-wrap">
            <div className={s.cols}>
              <Contents items={headings} />
              <div className={s.text}>
                <ArticleBody body={post.body} />
                {post.faqs.length > 0 && (
                  <>
                    <h2 id="frequently-asked-questions">Frequently asked questions</h2>
                    <div className={s.qa}>
                      {post.faqs.map((f, i) => (
                        <details key={f.q} open={i === 0}><summary><h3>{f.q}</h3><Plus size={20} aria-hidden="true" /></summary><p>{f.a}</p></details>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </article>
        {related.length > 0 && (
          <section className="st-sec st-soft" aria-labelledby="next-title">
            <div className="st-wrap">
              <div className={s.listHead}><h2 id="next-title">Keep reading</h2><a className="st-link" href="/blogs">All guides</a></div>
              <ul className={s.rows}>{related.map((p) => <PostRow key={p.slug} p={p} />)}</ul>
            </div>
          </section>
        )}
        <Close
          title={<>Turn these lessons <Hl tone="#fff">into your edge</Hl></>}
          text="JournalX logs your trades, scores your discipline and shows exactly where your P&L comes from. Free to start."
          second={["See all features", "/features"]}
        />
      </SiteShell>
    </>
  );
}
BlogPost.site = true;

function PostRow({ p }) {
  return <li><a href={`/blogs/${p.slug}`}><span className={s.meta}>{p.category}, {p.minutes} min read</span><h3>{p.title}</h3></a></li>;
}
