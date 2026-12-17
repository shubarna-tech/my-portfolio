import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  ...(process.env["NEXT_DIST_DIR"] ? { distDir: process.env["NEXT_DIST_DIR"] } : {}),
  poweredByHeader: false,
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
