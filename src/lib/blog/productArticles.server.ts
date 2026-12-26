// «Читайте в блозі» on the product page: the newest published articles that mention the product (its link or a «Товари»
// block, ./mentions). Which article mentions what is one small cached list (tag PRODUCT_ARTICLES_TAG, dropped by the
// posts' hook), so a product page never reads the articles' texts. Uses the Payload Local API and lib/revalidate.
import configPromise from '@payload-config'
import { getPayload } from 'payload'

import type { CardPost } from '@/components/blog/ArticleCard'
import { unstable_cache } from '@/lib/revalidate'

import { PRODUCT_ARTICLES_TAG } from './hooks.server'
import { mentions } from './mentions'

const published = { _status: { equals: 'published' as const } }

const loadMentions = unstable_cache(
  async () => {
    const payload = await getPayload({ config: configPromise })
    const { docs } = await payload.find({
      collection: 'posts',
      where: published,
      sort: '-publishedAt',
      limit: 500,
      depth: 0,
      overrideAccess: true,
      select: { content: true },
    })
    return docs.map((d) => ({ id: d.id, ...mentions(d.content) }))
  },
  ['product-articles'],
  { tags: [PRODUCT_ARTICLES_TAG], revalidate: 86_400 },
)

export async function articlesForProduct(
  product: { id: number; slug?: string | null },
  limit = 3,
): Promise<CardPost[]> {
  const ids = (await loadMentions())
    .filter((a) => a.ids.includes(product.id) || (!!product.slug && a.slugs.includes(product.slug)))
    .slice(0, limit)
    .map((a) => a.id)
  if (!ids.length) return []
  const payload = await getPayload({ config: configPromise })
  const { docs } = await payload.find({
    collection: 'posts',
    where: { and: [{ id: { in: ids } }, published] },
    sort: '-publishedAt',
    limit,
    depth: 1,
    overrideAccess: false,
    select: {
      title: true,
      slug: true,
      heroImage: true,
      coverImage: true,
      excerpt: true,
      publishedAt: true,
      tags: true,
      content: true,
    },
  })
  return docs
}
