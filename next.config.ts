import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactCompiler: true,
  cacheComponents: true,
  partialPrefetching: true,
  typedRoutes: true,
  poweredByHeader: false,
  images: {
    formats: ["image/avif", "image/webp"],
    // 100 is for the grainy star-field backdrop, which smears at the default 75.
    qualities: [75, 100],
  },
  experimental: {
    inlineCss: true,
    useOffline: true,
    turbopackChunking: { generateComponentChunks: true },
    turbopackRustReactCompiler: true,
    turbopackLazyDynamicImports: true,
    turbopackLazyDynamicImportsSSR: true,
    turbopackSeedCacheFromWorktree: true,
    agentUpgrade: "latest",
  },
  typescript: { ignoreBuildErrors: true },
  rewrites: () => [{ source: "/rider", destination: "/rider/index.html" }],
};

export default nextConfig;
