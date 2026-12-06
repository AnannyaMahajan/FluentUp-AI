import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  ...(process.env.VERCEL ? {} : { outputFileTracingRoot: process.cwd() }),
  serverExternalPackages: [],
};

export default nextConfig;
