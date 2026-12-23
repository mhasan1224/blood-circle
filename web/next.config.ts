import type { NextConfig } from "next";
import { fileURLToPath } from "node:url";

import { createApiProxyRewrite } from "./src/lib/api-proxy-config";

const repositoryRoot = fileURLToPath(new URL("..", import.meta.url));

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  async rewrites() {
    return [
      createApiProxyRewrite({
        nodeEnv: process.env.NODE_ENV,
        apiProxyTarget: process.env.API_PROXY_TARGET,
      }),
    ];
  },
  turbopack: {
    root: repositoryRoot,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
