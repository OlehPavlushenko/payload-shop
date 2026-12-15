// Admin preview links: /next/preview?path=<storefront path>&previewSecret=… for pages, products and posts. The secret is
// PREVIEW_SECRET, or one derived from PAYLOAD_SECRET when it is empty (never an empty secret). Server only (node:crypto).
import { createHash } from 'node:crypto'

import { shopSecret } from '@/lib/sign.server'
import type { PreviewSearchParams } from '@/app/(app)/next/preview/route'
import type { CollectionSlug, PayloadRequest } from 'payload'

const collectionPrefixMap = {
  pages: '',
  posts: '/blog',
  products: '/products',
} satisfies Partial<Record<CollectionSlug, string>>

/** The preview secret the links carry and app/(app)/next/preview checks. */
export const previewSecret = () =>
  process.env.PREVIEW_SECRET ||
  createHash('sha256').update(`preview:${shopSecret()}`).digest('hex').slice(0, 32)

type Props = {
  collection: keyof typeof collectionPrefixMap
  slug: string
  req: PayloadRequest
}

export const generatePreviewPath = ({ collection, slug }: Props) => {
  if (slug === undefined || slug === null) {
    return null
  }

  // Encode to support slugs with special characters
  const encodedSlug = encodeURIComponent(slug)

  const encodedParams = new URLSearchParams({
    path: `${collectionPrefixMap[collection]}/${encodedSlug}`,
    previewSecret: previewSecret(),
  } satisfies PreviewSearchParams)

  return `/next/preview?${encodedParams.toString()}`
}
