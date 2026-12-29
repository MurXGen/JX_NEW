import "@/styles/globals.css";
import "@/styles/tokens.css";
import "@/styles/jx-components.css";
import "@/styles/site.css";
import "@/styles/app-shell.css";
import { paintBrowserBar } from "@/utils/theme";
import * as gtag from "@/utils/gtag";
import Head from "next/head";
import { useEffect } from "react";
import { useRouter } from "next/router";
import dynamic from "next/dynamic";
import { DataProvider } from "@/api/DataContext";

/* Pages on the white site design set `Page.site = true`: they skip the
   app providers. Fonts come from components/site/fonts.js on every page. */
const AppExtras = dynamic(() => import("@/components/app/AppExtras"), { ssr: false });

export default function MyApp({ Component, pageProps }) {
  const router = useRouter();

  useEffect(() => { paintBrowserBar(); }, [router.asPath]);

  useEffect(() => {
    const handleRouteChange = (url) => gtag.pageview(url);
    router.events.on("routeChangeComplete", handleRouteChange);
    handleRouteChange(window.location.pathname);
    return () => router.events.off("routeChangeComplete", handleRouteChange);
  }, [router.events]);

  return (
    <>
      <Head>
        {/* Primary Meta */}
        <title>
          JournalX | The Ultimate Trading Journal for Stocks, Options, Forex &
          Crypto
        </title>
        <meta
          name="description"
          content="The all-in-one digital trading journal for Stocks, Options, Forex, Futures & Crypto. JournalX helps traders log, analyze, and optimize every trade with smart analytics to sharpen their edge and improve consistency."
        />
        <meta
          name="keywords"
          content="trading journal, trade analytics, AI trading journal, performance tracker, stock trading log, crypto trading journal, forex journal, trade analysis, trading performance app, journalx, trading tracker, best trading journal app, trading notebook, trader diary"
        />
        <meta name="google-adsense-account" content="ca-pub-9495953709882107" />
        <meta name="author" content="JournalX" />
        <meta name="robots" content="index, follow" />
        <meta
          name="googlebot"
          content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1"
        />
        <meta name="theme-color" content="#ffffff" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, viewport-fit=cover"
        />
        <meta name="application-name" content="JournalX" />
        <meta name="apple-mobile-web-app-title" content="JournalX" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta
          name="apple-mobile-web-app-status-bar-style"
          content="black-translucent"
        />
        <meta name="format-detection" content="telephone=no" />

        {/* Open Graph / Facebook, absolute URLs required by crawlers */}
        {/* `key` props let individual pages override these without
            emitting duplicate og:* tags (next/head dedupes by key). */}
        <meta key="og:type" property="og:type" content="website" />
        <meta key="og:site_name" property="og:site_name" content="JournalX" />
        <meta key="og:locale" property="og:locale" content="en_US" />
        <meta key="og:url" property="og:url" content="https://journalx.app" />
        <meta
          key="og:title"
          property="og:title"
          content="JournalX – Smarter Trading Journal for Stocks, Options, Forex & Crypto"
        />
        <meta
          key="og:description"
          property="og:description"
          content="Track, review, and refine your trades across markets. JournalX helps you discover performance insights, identify patterns, and improve your trading discipline."
        />
        <meta
          key="og:image"
          property="og:image"
          content="https://journalx.app/assets/JournalX_Banner.png"
        />
        <meta key="og:image:width" property="og:image:width" content="1200" />
        <meta key="og:image:height" property="og:image:height" content="630" />
        <meta
          key="og:image:alt"
          property="og:image:alt"
          content="JournalX, trading journal and analytics dashboard"
        />

        {/* Twitter Meta */}
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:url" content="https://journalx.app" />
        <meta
          name="twitter:title"
          content="JournalX | Smart Trading Journal for Stocks, Options & Crypto"
        />
        <meta
          name="twitter:description"
          content="JournalX empowers traders to log and analyze trades across multiple markets with AI-powered insights to boost performance and consistency."
        />
        <meta
          name="twitter:image"
          content="https://journalx.app/assets/JournalX_Banner.png"
        />
        <meta
          name="twitter:image:alt"
          content="JournalX, trading journal and analytics dashboard"
        />

        {/* Theme initialization */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function () {
        const savedTheme = localStorage.getItem('theme') === 'dark' ? 'dark' : 'light';
        document.documentElement.classList.add(savedTheme);
      })();`,
          }}
        />

        {/* GA4 */}
        {process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID && (
          <>
            {/* The tag waits for the page to finish loading. Events queue in
                dataLayer until then. */}
            <script
              dangerouslySetInnerHTML={{
                __html: `addEventListener('load',function(){setTimeout(function(){var s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id=${process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID}';document.head.appendChild(s)},1500)})`,
              }}
            />
            <script
              dangerouslySetInnerHTML={{
                __html: `
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', '${process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID}', { send_page_view: false });
          `,
              }}
            />
          </>
        )}

        {/* Meta (Facebook) Pixel, powers retargeting + funnel events via utils/gtag */}
        {process.env.NEXT_PUBLIC_FB_PIXEL_ID && (
          <>
            <script
              dangerouslySetInnerHTML={{
                __html: `
            !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
            n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
            n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
            t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script',
            'https://connect.facebook.net/en_US/fbevents.js');
            fbq('init', '${process.env.NEXT_PUBLIC_FB_PIXEL_ID}');
            fbq('track', 'PageView');
          `,
              }}
            />
            <noscript
              dangerouslySetInnerHTML={{
                __html: `<img height="1" width="1" style="display:none" src="https://www.facebook.com/tr?id=${process.env.NEXT_PUBLIC_FB_PIXEL_ID}&ev=PageView&noscript=1"/>`,
              }}
            />
          </>
        )}
      </Head>
      {Component.site ? (
        <Component {...pageProps} />
      ) : (
        <DataProvider>
          <AppExtras />
          <Component {...pageProps} />
        </DataProvider>
      )}
    </>
  );
}
