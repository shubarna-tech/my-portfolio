import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

export default function nextConfig(phase: string): NextConfig {
  const distDir =
    process.env["NEXT_DIST_DIR"] ||
    (phase === PHASE_DEVELOPMENT_SERVER ? ".next-dev" : ".next");

  return {
    output: "export",
    distDir,
    devIndicators: false,
    poweredByHeader: false,
    images: {
      unoptimized: true,
    },
  };
}
