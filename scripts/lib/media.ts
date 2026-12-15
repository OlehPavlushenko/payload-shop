// Download an image URL into the Payload Media collection once: the file name is derived from the URL
// (prefix + last path segment), and an existing Media doc with that name is reused on re-runs.
// Used by the theme import (logo, slides, brand logos, banners).
import type { Payload } from 'payload'

export async function mediaFromUrl(
  payload: Payload,
  url: string,
  alt: string,
  { prefix = 'theme', width = 2000 }: { prefix?: string; width?: number } = {},
): Promise<number | null> {
  const u = new URL(url)
  const base = decodeURIComponent(u.pathname.split('/').pop() ?? 'image')
  const filename = `${prefix}-${base}`.replace(/[^\w.-]+/g, '-')
  const found = await payload.find({
    collection: 'media',
    where: { filename: { equals: filename } },
    limit: 1,
  })
  if (found.docs[0]) return found.docs[0].id as number

  if (u.hostname === 'cdn.shopify.com' && !/\.svg$/i.test(base))
    u.searchParams.set('width', String(width))
  const res = await fetch(u)
  if (!res.ok) {
    payload.logger.warn(`image ${url}: HTTP ${res.status}, skipped`)
    return null
  }
  const data = Buffer.from(await res.arrayBuffer())
  const ext = base.split('.').pop()?.toLowerCase() ?? 'png'
  const doc = await payload.create({
    collection: 'media',
    data: { alt },
    file: {
      data,
      mimetype: res.headers.get('content-type') ?? `image/${ext}`,
      name: filename,
      size: data.length,
    },
  })
  return doc.id as number
}
