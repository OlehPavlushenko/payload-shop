// A blog post's two covers from the products its SAVED text mentions (./mentions, up to 3): the wide main picture
// (1920×1080) and the 4:3 list cover (1440×1080), drawn by ./cover.server and saved to Media. The post itself is not
// changed. Used by POST /api/posts/:id/cover (the button «Обкладинка з товарів») and the blog plan (./plan.server).
import type { PayloadRequest } from 'payload'

import type { Media, Post } from '@/payload-types'

import { coverParts, productPhotos, renderCover, type CoverParts } from './cover.server'
import { mentions } from './mentions'

async function productIds(req: PayloadRequest, content: unknown): Promise<number[]> {
  const { ids, slugs } = mentions(content)
  if (ids.length < 3 && slugs.length) {
    const { docs } = await req.payload.find({
      collection: 'products',
      where: { slug: { in: slugs } },
      depth: 0,
      pagination: false,
      overrideAccess: true,
      select: { slug: true },
    })
    for (const s of slugs) {
      const d = docs.find((x) => x.slug === s)
      if (d && !ids.includes(d.id)) ids.push(d.id)
    }
  }
  return ids.slice(0, 3)
}

/** Draws and saves both covers; null when the article mentions no product with a photo. No tint: the section's. */
export async function drawCovers(
  req: PayloadRequest,
  post: Pick<Post, 'id' | 'title' | 'slug' | 'content'>,
  tint?: string,
): Promise<{ hero: Media; cover: Media; parts: CoverParts; products: number } | null> {
  const ids = await productIds(req, post.content)
  const photos = await productPhotos(req.payload, ids)
  if (!photos.length) return null
  const parts = tint ? { tint } : { tint: (await coverParts(req.payload, ids)).tint }
  const alt = post.title || 'Обкладинка статті'
  const base = `blog-${post.slug || post.id}-${Date.now().toString(36)}`
  const save = (data: Buffer, name: string) =>
    req.payload.create({
      collection: 'media',
      data: { alt },
      file: { data, mimetype: 'image/jpeg', name, size: data.length },
      overrideAccess: true,
      req,
    })
  const [wide, card] = await Promise.all([
    renderCover(photos, parts, 1920, 1080),
    renderCover(photos, parts, 1440, 1080),
  ])
  const hero = await save(wide, `${base}.jpg`)
  const cover = await save(card, `${base}-card.jpg`)
  return { hero, cover, parts, products: ids.length }
}
