import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Self-contained server output for container/preview hosting (Vercel ignores it).
  output: "standalone",
};

export default nextConfig;
