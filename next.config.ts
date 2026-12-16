import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    // The dashboard moved under the TKA module; keep old links and bookmarks working
    return [{ source: '/dashboard', destination: '/tka/dashboard', permanent: false }];
  },
};

export default nextConfig;
