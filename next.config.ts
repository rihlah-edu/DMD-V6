import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  /* config options here */
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
  serverExternalPackages: ["idb", "html2pdf.js"],
  allowedDevOrigins: [
    "preview-chat-6c1151d9-9a55-45f5-9c91-6ff383ffc0b7.space-z.ai",
  ],
};

export default nextConfig;
