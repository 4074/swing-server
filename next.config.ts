import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Native / CJS packages must stay outside the Next.js bundler.
  serverExternalPackages: ['mongoose', 'sharp', 'cos-nodejs-sdk-v5', 'chinese-lunar'],
}

export default nextConfig
