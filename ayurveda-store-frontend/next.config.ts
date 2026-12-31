import type { NextConfig } from 'next';

/**
 * Next.js configuration.
 *
 * The original file declared `module.exports` inside a `.ts` file, so the
 * typed `NextConfig` was never applied. This uses a real ESM default export.
 *
 * `remotePatterns` must list every host that can appear in a product image:
 * Unsplash for the seeded catalogue, plus the API origin, because images an
 * admin uploads are served by the backend at /uploads/... and `next/image`
 * refuses any host not declared here.
 */
const apiUrl = new URL(process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000');

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'images.unsplash.com' },
      {
        protocol: apiUrl.protocol.replace(':', '') as 'http' | 'https',
        hostname: apiUrl.hostname,
        port: apiUrl.port || undefined,
        pathname: '/uploads/**',
      },
    ],
  },
};

export default nextConfig;
