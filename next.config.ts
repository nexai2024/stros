import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  // Off for the Workers build: auth-gated pages read cookies and the build
  // does not prerender them.
  cacheComponents: false,
  // pg resolves pg-cloudflare through a workerd-only export, which the Node
  // file tracer misses. Add the package files so the Worker bundle can find
  // dist/index.js (Postgres over Cloudflare sockets).
  outputFileTracingIncludes: {
    "/**/*": [
      "./node_modules/pg-cloudflare/dist/**/*",
      "./node_modules/pg-cloudflare/esm/**/*",
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
