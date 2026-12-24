import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@pokemon-desktop/core'],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
