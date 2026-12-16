import type { NextConfig } from "next";

// Cache Components is off: every page is per-user and permission-checked on each request,
// so there is nothing to prerender. See docs/TECHNICAL_ARCHITECTURE.md §3.
const nextConfig: NextConfig = {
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
