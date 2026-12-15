// Next.js config: Payload integration, image sources (Payload media), redirects. NEXT_DIST_DIR / NEXT_TSCONFIG let
// the smoke tests (tests/smoke/server.mjs) build and start a second server beside the main `pnpm dev`: Next 16 locks
// its distDir (.next/dev/lock), so that one builds into .next/smoke with its own tsconfig.smoke.json. SMOKE_BUILD=1
// (that build only) skips the type check (typecheck is its own step) and lets images load from localhost.
// SHOP_VERSION / SHOP_COMMIT (package.json version, git commit) are built in for the admin's «Для розробника».
// Security headers on every answer: no framing by other sites (the theme editor frames the shop from the same
// origin), no MIME sniffing, a short referrer to other sites; HSTS is Caddy's (deploy/Caddyfile, HTTPS only).
import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'
import path from 'path'
import { fileURLToPath } from 'url'
import { execSync } from 'child_process'
import { readFileSync } from 'fs'

const __filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(__filename)
import { redirects } from './redirects'

const NEXT_PUBLIC_SERVER_URL = process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000'

// The shop's version (package.json, set by pnpm release) and the commit it was built from, shown in the admin
// («Налаштування → Для розробника»), so it's clear what a client's shop runs
const SHOP_VERSION = JSON.parse(readFileSync(path.join(dirname, 'package.json'), 'utf8'))
  .version as string
let SHOP_COMMIT = ''
try {
  SHOP_COMMIT = execSync('git rev-parse --short HEAD', {
    cwd: dirname,
    stdio: ['ignore', 'pipe', 'ignore'],
  })
    .toString()
    .trim()
} catch {
  // Not a git checkout: the version alone
}

const nextConfig: NextConfig = {
  distDir: process.env.NEXT_DIST_DIR || '.next',
  env: { SHOP_VERSION, SHOP_COMMIT },
  typescript: {
    tsconfigPath: process.env.NEXT_TSCONFIG || 'tsconfig.json',
    ignoreBuildErrors: process.env.SMOKE_BUILD === '1',
  },
  // Temporarily required on Windows until Next.js fixes Turbopack Sass resolution.
  // See: https://github.com/vercel/next.js/issues/86431
  sassOptions: {
    loadPaths: ['./node_modules/@payloadcms/ui/dist/scss/'],
  },
  images: {
    // In dev the media URL is http://localhost:3000/..., a private IP that Next 16 refuses to optimize.
    // On a client's VPS the URL is the shop's public domain, so this stays off in production (LOCAL_IMAGES=1: a
    // local production build, scripts/client-preview.mjs).
    dangerouslyAllowLocalIP:
      process.env.NODE_ENV !== 'production' ||
      process.env.SMOKE_BUILD === '1' ||
      process.env.LOCAL_IMAGES === '1',
    localPatterns: [
      {
        pathname: '/api/media/file/**',
      },
      {
        pathname: '/api/review-photos/file/**',
      },
    ],
    // 75 for every picture (AVIF / WebP at 75 look the same as 90 and weigh about a third less); 90 / 100 stay valid
    // for old cached URLs
    qualities: [75, 90, 100],
    // AVIF first (20–30% lighter than WebP), WebP for older browsers; resized copies kept 30 days — uploads keep their
    // file names, and a 1-core VPS must not re-encode every picture every 4 hours (Next 16 default)
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 60 * 60 * 24 * 30,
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
  // Inline CSS is OFF: Next put the whole stylesheet into every page twice (a <style> and again in the RSC data,
  // ~260 KB each), the product page HTML grew to 1.1 MB and nothing was cached between pages. Measured 2026-12-10 on
  // the same build: external CSS 68–72 vs inline 54–60 (Lighthouse, phone). INLINE_CSS=1 turns it on to compare.
  experimental: { inlineCss: process.env.INLINE_CSS === '1' },
  redirects,
  headers: async () => [
    {
      source: '/:path*',
      headers: [
        { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      ],
    },
  ],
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
