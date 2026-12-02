// /sitemap.xml for search engines: the home page, catalogue, brands and categories lists, every published product,
// category, page and blog post with its last change. The site address is NEXT_PUBLIC_SERVER_URL. Rebuilt at most
// once an hour. Uses the Payload Local API.
import { categoryPath } from '@/lib/categoryPath'
import configPromise from '@payload-config'
import type { MetadataRoute } from 'next'
import { getPayload } from 'payload'

export const revalidate = 3600

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000').replace(/\/$/, '')
  const payload = await getPayload({ config: configPromise })
  const find = (collection: 'products' | 'categories' | 'pages' | 'posts', published = true) =>
    payload
      .find({
        collection,
        pagination: false,
        depth: 0,
        overrideAccess: false,
        ...(published ? { where: { _status: { equals: 'published' } } } : {}),
        select: { slug: true, updatedAt: true, ...(collection === 'categories' ? { kind: true } : {}) },
      })
      .then((r) => r.docs as { slug?: string | null; updatedAt: string; kind?: string | null }[])
      .catch(() => [])
  const [products, categories, pages, posts] = await Promise.all([find('products'), find('categories', false), find('pages'), find('posts')])

  const at = (p: string, d?: string, priority = 0.6): MetadataRoute.Sitemap[number] => ({
    url: `${base}${p}`,
    ...(d ? { lastModified: new Date(d) } : {}),
    priority,
  })
  return [
    at('/', undefined, 1),
    at('/shop', undefined, 0.9),
    at('/brands', undefined, 0.6),
    at('/categories', undefined, 0.6),
    at('/blog', undefined, 0.6),
    ...categories.filter((c) => c.slug).map((c) => at(categoryPath(c.slug!, c.kind), c.updatedAt, 0.8)),
    ...products.filter((p) => p.slug).map((p) => at(`/products/${p.slug}`, p.updatedAt, 0.8)),
    ...pages.filter((p) => p.slug && p.slug !== 'home').map((p) => at(`/${p.slug}`, p.updatedAt, 0.5)),
    ...posts.filter((p) => p.slug).map((p) => at(`/blog/${p.slug}`, p.updatedAt, 0.6)),
  ]
}
