import type { NextConfig } from "next";

// The UI reads the repository's plain files on every request, so nothing is prerendered or cached.
const nextConfig: NextConfig = {
  cacheComponents: false,
  partialPrefetching: false,
};

export default nextConfig;
