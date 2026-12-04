/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    // AVIF first (smallest), WebP fallback; original format only if neither is accepted.
    formats: ["image/avif", "image/webp"],
    // Optimized variants are immutable per source path; cache them for 30 days.
    minimumCacheTTL: 2592000,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.pexels.com',
      },
    ],
  },
  experimental: {
    agentUpgrade: "security",
  },
};

export default nextConfig;
