import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    root: import.meta.dirname,
  },
  // Acceptance tests and local tooling reach the dev server through
  // 127.0.0.1 while it boots on localhost; without this Next.js answers
  // dev-only asset requests from that origin with 403.
  allowedDevOrigins: ["127.0.0.1", "localhost"],
};

export default nextConfig;
