import type { NextConfig } from "next";

const READY_MADE_PAGES = "/((?!dashboard|login|signup|forgot-password|new-password|auth|invite|wedding|api).*)";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Netlify knows the site's real address, including your own domain later. Elsewhere .env.local says it.
  env: { NEXT_PUBLIC_SITE_URL: (process.env.NETLIFY && process.env.URL) || process.env.NEXT_PUBLIC_SITE_URL || "" },
  poweredByHeader: false,
  // Photos are shrunk in the browser first; this leaves room for one.
  experimental: { serverActions: { bodySizeLimit: "2mb" } },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
        ],
      },
      {
        // The other pages get a stricter policy from src/proxy.ts.
        source: READY_MADE_PAGES,
        headers: [
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "production" ? "" : " 'unsafe-eval'"}`,
              "style-src 'self' 'unsafe-inline'",
              "img-src 'self' data: blob:",
              "font-src 'self' data:",
              "connect-src 'self' data: blob:",
              "object-src 'none'",
              "base-uri 'none'",
              "form-action 'self'",
              "frame-ancestors 'none'",
            ].join("; "),
          },
        ],
      },
    ];
  },
};

export default nextConfig;
