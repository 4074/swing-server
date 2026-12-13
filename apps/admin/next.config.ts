import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  transpilePackages: ['@swing/shared', '@swing/core'],
  serverExternalPackages: [
    'mongoose',
    'sharp',
    'ioredis',
    'cos-nodejs-sdk-v5',
    'chinese-lunar',
    'pinyin',
  ],
  images: {
    unoptimized: true,
  },
}

export default nextConfig
