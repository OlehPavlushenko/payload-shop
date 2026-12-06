// Next.js config: Payload integration, image sources (Payload media), redirects. NEXT_DIST_DIR / NEXT_TSCONFIG let
// the smoke tests (tests/smoke/server.mjs) build and start a second server beside the main `pnpm dev`: Next 16 locks
// its distDir (.next/dev/lock), so that one builds into .next/smoke with its own tsconfig.smoke.json. SMOKE_BUILD=1
// (that build only) skips the type check (typecheck is its own step) and lets images load from localhost.
import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(__filename)
import { redirects } from './redirects'

const NEXT_PUBLIC_SERVER_URL = process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000'

const nextConfig: NextConfig = {
  distDir: process.env.NEXT_DIST_DIR || '.next',
  typescript: { tsconfigPath: process.env.NEXT_TSCONFIG || 'tsconfig.json', ignoreBuildErrors: process.env.SMOKE_BUILD === '1' },
  // Temporarily required on Windows until Next.js fixes Turbopack Sass resolution.
  // See: https://github.com/vercel/next.js/issues/86431
  sassOptions: {
    loadPaths: ['./node_modules/@payloadcms/ui/dist/scss/'],
  },
  images: {
    // In dev the media URL is http://localhost:3000/..., a private IP that Next 16 refuses to optimize.
    // On a client's VPS the URL is the shop's public domain, so this stays off in production (LOCAL_IMAGES=1: a
    // local production build, scripts/client-preview.mjs).
    dangerouslyAllowLocalIP: process.env.NODE_ENV !== 'production' || process.env.SMOKE_BUILD === '1' || process.env.LOCAL_IMAGES === '1',
    localPatterns: [
      {
        pathname: '/api/media/file/**',
      },
    ],
    qualities: [90, 100],
    remotePatterns: [
      ...[NEXT_PUBLIC_SERVER_URL /* 'https://example.com' */].map((item) => {
        const url = new URL(item)

        return {
          hostname: url.hostname,
          protocol: url.protocol.replace(':', '') as 'http' | 'https',
        }
      }),
    ],
  },
  reactStrictMode: true,
  redirects,
  webpack: (webpackConfig) => {
    webpackConfig.resolve.extensionAlias = {
      '.cjs': ['.cts', '.cjs'],
      '.js': ['.ts', '.tsx', '.js', '.jsx'],
      '.mjs': ['.mts', '.mjs'],
    }

    return webpackConfig
  },
  turbopack: {
    root: path.resolve(dirname),
  },
}

export default withPayload(nextConfig)
