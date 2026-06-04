import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",

  // ── Compression (gzip) ──
  compress: true,

  // ── React Strict Mode (disabled intentionally — double-renders cause issues with this app) ──
  reactStrictMode: false,

  typescript: {
    ignoreBuildErrors: true,
  },

  // ── Server-only packages that shouldn't be bundled for client ──
  serverExternalPackages: ["idb", "html2pdf.js"],

  // ── Image Optimization ──
  images: {
    formats: ["image/avif", "image/webp"],
    deviceSizes: [640, 750, 828, 1080, 1200],
    imageSizes: [16, 32, 48, 64, 96, 128, 256],
  },

  // ── Caching & Security Headers ──
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "X-DNS-Prefetch-Control",
            value: "on",
          },
          {
            key: "X-Frame-Options",
            value: "SAMEORIGIN",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
        ],
      },
      {
        // Static assets — long cache (1 year with immutable)
        source: "/(.*)\\.(ico|png|jpg|jpeg|gif|svg|woff|woff2|ttf|eot|otf)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        // Next.js static chunks — medium cache
        source: "/_next/static/(.*)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },

  allowedDevOrigins: [
    "preview-chat-6c1151d9-9a55-45f5-9c91-6ff383ffc0b7.space-z.ai",
    "21.0.2.240",
    "localhost:3000",
    "127.0.0.1:3000",
  ],
};

export default nextConfig;
