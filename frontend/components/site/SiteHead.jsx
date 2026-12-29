/* Search and share tags for a public page. `ld` is a list of JSON-LD objects.
   The og keys replace the defaults in _app instead of repeating them. */

import Head from "next/head";

export const SITE_URL = "https://journalx.app";
const BANNER = `${SITE_URL}/assets/JournalX_Banner.png`;

export const faqLd = (faqs) => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
});

/* crumbs: [name, path] */
export const crumbLd = (crumbs) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [["Home", ""], ...crumbs].map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: `${SITE_URL}${path}` })),
});

export default function SiteHead({ title, desc, keywords, path, type = "website", shareTitle = title, ld = [] }) {
  const url = `${SITE_URL}${path}`;
  return (
    <Head>
      <title>{title}</title>
      <meta name="description" content={desc} />
      {keywords && <meta name="keywords" content={keywords} />}
      <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large" />
      <link rel="canonical" href={url} />
      <meta key="og:type" property="og:type" content={type} />
      <meta key="og:title" property="og:title" content={shareTitle} />
      <meta key="og:description" property="og:description" content={desc} />
      <meta key="og:url" property="og:url" content={url} />
      <meta key="og:image" property="og:image" content={BANNER} />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:url" content={url} />
      <meta name="twitter:title" content={shareTitle} />
      <meta name="twitter:description" content={desc} />
      <meta name="twitter:image" content={BANNER} />
      <meta name="theme-color" content="#ffffff" />
      {ld.map((o, i) => <script key={`ld-${i}`} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(o) }} />)}
    </Head>
  );
}
