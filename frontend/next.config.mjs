// next.config.mjs
import withPWAInit from "next-pwa";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,

  // ------------------------------
  // Netlify: keep the server function small (250 MB limit).
  // Nothing on the server reads public/ at runtime — it is served as static
  // files from the CDN — so don't trace it into the function bundle.
  // ------------------------------
  outputFileTracingExcludes: {
    "*": ["public/**"],
  },

  // ------------------------------
  // 301/308 redirects: old /blog route renamed to /blogs
  // Preserves SEO equity and keeps old inbound links working.
  // ------------------------------
  async redirects() {
    return [
      { source: "/blog", destination: "/blogs", permanent: true },
      { source: "/blog/:slug*", destination: "/blogs/:slug*", permanent: true },
      // pages removed in the redesign, so old bookmarks still land somewhere useful.
      // /payment-verify asked people to pay a placeholder UPI ID and must never open again.
      ...Object.entries({
        "/payment-verify": "/pricing",
        "/checkoutonline": "/pricing",
        "/pricingpage": "/pricing",
        "/login1": "/login",
        "/register1": "/register",
        "/dashboard1": "/dashboard",
        "/dashboard-web": "/dashboard",
        "/addTrade": "/dashboard?log=1",
        "/trade": "/dashboard?view=trades",
        "/export": "/dashboard?view=importexport",
        "/share-trades": "/dashboard?view=share",
        "/events": "/dashboard?view=markets",
        "/settings": "/profile",
        "/journal-setting": "/accounts",
      }).map(([source, destination]) => ({ source, destination, permanent: false })),
    ];
  },

  // ------------------------------
  // 🔐 FIX: Paddle iframe allowed via CSP
  // (Applied only in PRODUCTION)
  // ------------------------------
  async headers() {
    if (process.env.NODE_ENV === "production") {
      return [
        {
          source: "/(.*)",
          headers: [
            {
              key: "Content-Security-Policy",
              value: `
                default-src * data: blob: 'unsafe-inline' 'unsafe-eval';
                script-src * blob: data: 'unsafe-inline' 'unsafe-eval';
                style-src * 'unsafe-inline';
                img-src * data: blob:;
                connect-src *;
                frame-src https://*.paddle.com https://buy.paddle.com *;
                frame-ancestors 'self' https://*.paddle.com https://buy.paddle.com;
              `.replace(/\s+/g, " "),
            },
          ],
        },
      ];
    }

    // No CSP in development → fixes 403 & frame errors
    return [];
  },

  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "cdn.journalx.app",
        pathname: "/**",
      },
    ],
  },

  webpack(config) {
    config.module.rules.push({
      test: /\.svg$/,
      type: "asset/resource",
    });
    return config;
  },
};

// ------------------------------
// 🟩 Initialize next-pwa
// ------------------------------
const withPWA = withPWAInit({
  dest: "public",
  register: true,
  skipWaiting: true,
  disable: process.env.NODE_ENV === "development",
});

// 🟩 Export merged config
export default withPWA(nextConfig);
