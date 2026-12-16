import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Self-contained server output for container/preview hosting (Vercel ignores it).
  output: "standalone",
  // The Zama SDK has Node-specific entry points (@zama-fhe/sdk/node) used by the
  // demo route handlers; keep it external to the server bundle so its runtime
  // requires resolve normally.
  serverExternalPackages: ["@zama-fhe/sdk", "viem"],
};

export default nextConfig;
