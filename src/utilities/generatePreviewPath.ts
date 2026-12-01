// Admin preview links: /next/preview?path=<storefront path>&previewSecret=… for pages, products and posts.
import type { PreviewSearchParams } from '@/app/(app)/next/preview/route'
import type { CollectionSlug, PayloadRequest } from 'payload'

const collectionPrefixMap = {
  pages: '',
  posts: '/blog',
  products: '/products',
} satisfies Partial<Record<CollectionSlug, string>>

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
    previewSecret: process.env.PREVIEW_SECRET || '',
  } satisfies PreviewSearchParams)

  return `/next/preview?${encodedParams.toString()}`
}
