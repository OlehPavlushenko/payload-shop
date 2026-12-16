// /sitemap.xml for search engines: the home page, catalogue, brands and categories lists, every published product
// (with its photos), category, info page, blog post and the «Збери свій набір» pages (/bundle, /bundle/<slug>), the gift card and the quiz when they are on, with its last change — once each; service pages (thank-you,
// wishlist, compare) stay out. The site address is NEXT_PUBLIC_SERVER_URL. Rebuilt at most once an hour. Uses the
// Payload Local API. Empty while the shop is closed or in «Режим демо» («Доступ до магазину»; its save drops this cache).
import { getStoreAccess } from '@/lib/storeAccess.server'
import { bundleDefs } from '@/lib/bundles.server'
import { categoryPath } from '@/lib/categoryPath'
import { NOINDEX_PAGES } from '@/lib/noindexPages'
import { featureOn } from '@/lib/features'
import { getCachedGlobal } from '@/utilities/getGlobals'
import configPromise from '@payload-config'
import type { MetadataRoute } from 'next'
import { getPayload } from 'payload'

export const revalidate = 3600

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000').replace(/\/$/, '')
  const access = await getStoreAccess().catch(() => null)
  if (access?.closed || access?.hideFromSearch) return []
  const payload = await getPayload({ config: configPromise })
  const find = (collection: 'products' | 'categories' | 'pages' | 'posts', published = true) =>
    payload
      .find({
        collection,
        pagination: false,
        overrideAccess: false,
        ...(published ? { where: { _status: { equals: 'published' } } } : {}),
        depth: collection === 'products' ? 1 : 0,
        select: {
          slug: true,
          updatedAt: true,
          ...(collection === 'categories' ? { kind: true } : {}),
          ...(collection === 'products' ? { gallery: true } : {}),
        },
      })
      .then(
        (r) =>
          r.docs as {
            slug?: string | null
            updatedAt: string
            kind?: string | null
            gallery?: { image?: unknown }[] | null
          }[],
      )
      .catch(() => [])
  const [products, categories, pages, posts, bundles, quiz, checkout] = await Promise.all([
    find('products'),
    find('categories', false),
    find('pages'),
    find('posts'),
    bundleDefs(payload).catch(() => []),
    getCachedGlobal('quiz', 0)().catch(() => null),
    getCachedGlobal('checkout-settings', 0)().catch(() => null),
  ])
  // Same conditions as the pages themselves (a switched-off quiz / gift card is a 404 there)
  const quizOn = featureOn('quiz') && !!quiz?.enabled && !!quiz.questions?.length
  const giftOn = !!checkout && checkout.giftCards?.enabled !== false

  const at = (
    p: string,
    d?: string,
    priority = 0.6,
    images?: string[],
  ): MetadataRoute.Sitemap[number] => ({
    url: `${base}${p}`,
    ...(d ? { lastModified: new Date(d) } : {}),
    priority,
    ...(images?.length ? { images } : {}),
  })
  const photos = (g?: { image?: unknown }[] | null) =>
    (g ?? [])
      .map((x) =>
        x.image && typeof x.image === 'object' ? (x.image as { url?: string | null }).url : null,
      )
      .filter((u): u is string => !!u)
      .slice(0, 5)
      .map((u) => `${base}${u}`)
  // Pages that are service screens or already listed above
  const skip = new Set(['home', ...NOINDEX_PAGES, 'wishlist', 'compare', 'brands', 'categories'])
  const home = pages.find((p) => p.slug === 'home')
  return [
    at('/', home?.updatedAt, 1),
    at('/shop', undefined, 0.9),
    at('/brands', undefined, 0.6),
    at('/categories', undefined, 0.6),
    at('/blog', undefined, 0.6),
    ...(giftOn ? [at('/gift-card', undefined, 0.5)] : []),
    ...(quizOn ? [at('/quiz', undefined, 0.5)] : []),
    ...(bundles.length
      ? [
          at('/bundle', undefined, 0.7),
          ...bundles.map((b) => at(`/bundle/${b.slug}`, undefined, 0.7)),
        ]
      : []),
    ...categories
      .filter((c) => c.slug)
      .map((c) => at(categoryPath(c.slug!, c.kind), c.updatedAt, 0.8)),
    ...products
      .filter((p) => p.slug)
      .map((p) => at(`/products/${p.slug}`, p.updatedAt, 0.8, photos(p.gallery))),
    ...pages
      .filter((p) => p.slug && !skip.has(p.slug))
      .map((p) => at(`/${p.slug}`, p.updatedAt, 0.5)),
    ...posts.filter((p) => p.slug).map((p) => at(`/blog/${p.slug}`, p.updatedAt, 0.6)),
  ]
}
