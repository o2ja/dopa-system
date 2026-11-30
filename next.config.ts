import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone", // the Dockerfile runs .next/standalone/server.js
  serverExternalPackages: ["tesseract.js"], // its Node worker script must load from node_modules, not the bundle
  cacheComponents: true,
  partialPrefetching: true,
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
