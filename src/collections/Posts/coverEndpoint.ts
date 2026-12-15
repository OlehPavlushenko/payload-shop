// Blog post endpoints for «Обкладинка з товарів» (components/admin/BlogCover), content managers only:
// - GET  /api/posts/cover-options — the colours to offer: the home page's category tiles first, then a few calm extras;
// - POST /api/posts/:id/cover { tint? } — takes up to 3 products the SAVED article mentions (its «Товари»
//   blocks first, then /products/… links), draws the wide main picture (1920×1080) and the 4:3 list cover (1440×1080)
//   with lib/blog/cover.server, saves both to Media and returns their ids for the form (the post itself is not saved).
//   Without tint: the colour of the home tile of the first product's section.
// Uses lib/api.server (fail, jsonBody, routeId), access/roles and the Payload Local API.
import type { Endpoint, PayloadRequest } from 'payload'

import { can } from '@/access/roles'
import { fail, jsonBody, routeId } from '@/lib/api.server'
import { coverParts, productPhotos, renderCover } from '@/lib/blog/cover.server'

const EXTRA_TINTS = ['#ece6f3', '#e6ece4', '#f3ece4', '#e4e9f2']
const HEX = /^#[0-9a-f]{6}$/i

type Doc = Record<string, unknown>

/** Product ids and slugs the article mentions, in order: «Товари» blocks first, then links. */
function mentions(content: unknown): { ids: number[]; slugs: string[] } {
  const ids: number[] = []
  const slugs: string[] = []
  const walk = (v: unknown, depth = 0) => {
    if (depth > 30 || !v || typeof v !== 'object') {
      if (typeof v === 'string')
        for (const m of v.matchAll(/\/products\/([a-z0-9-]+)/g)) slugs.push(m[1])
      return
    }
    const d = v as Doc
    if (d.blockType === 'articleProducts' && Array.isArray(d.products))
      for (const p of d.products)
        ids.push(typeof p === 'object' && p ? (p as { id: number }).id : (p as number))
    for (const x of Array.isArray(v) ? v : Object.values(d)) walk(x, depth + 1)
  }
  walk(content)
  return { ids: [...new Set(ids.filter((x) => typeof x === 'number'))], slugs: [...new Set(slugs)] }
}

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

export const coverOptionsEndpoint: Endpoint = {
  path: '/cover-options',
  method: 'get',
  handler: async (req) => {
    if (!can(req.user, 'content')) return fail('Немає доступу', 403)
    const { docs } = await req.payload.find({
      collection: 'pages',
      where: { slug: { equals: 'home' } },
      depth: 1,
      limit: 1,
      overrideAccess: true,
    })
    const tiles = (docs[0]?.layout ?? [])
      .filter((b) => b.blockType === 'categoryTiles')
      .flatMap((b) => (b as { tiles?: { title?: string; tint?: string | null }[] }).tiles ?? [])
      .filter((t) => t.tint && HEX.test(t.tint))
      .map((t) => ({ tint: t.tint!, label: t.title ?? '' }))
    const tints = [
      ...tiles,
      ...EXTRA_TINTS.filter((x) => !tiles.some((t) => t.tint === x)).map((tint) => ({
        tint,
        label: '',
      })),
    ]
    return Response.json({ ok: true, tints })
  },
}

export const coverEndpoint: Endpoint = {
  path: '/:id/cover',
  method: 'post',
  handler: async (req) => {
    if (!can(req.user, 'content')) return fail('Немає доступу', 403)
    const id = routeId(req)
    if (!id) return fail('Спершу збережіть статтю', 400)
    const body = await jsonBody<{ tint?: unknown }>(req)
    const post = await req.payload
      .findByID({ collection: 'posts', id, draft: true, depth: 0, overrideAccess: true })
      .catch(() => null)
    if (!post) return fail('Статтю не знайдено', 404)

    const ids = await productIds(req, post.content)
    const photos = await productPhotos(req.payload, ids)
    if (!photos.length)
      return fail(
        'У статті немає товарів: додайте блок «Товари» або посилання на товар і збережіть статтю',
        400,
      )
    const auto = await coverParts(req.payload, ids)
    const parts = {
      tint: typeof body.tint === 'string' && HEX.test(body.tint) ? body.tint : auto.tint,
    }
    const alt = post.title || 'Обкладинка статті'
    const base = `blog-${post.slug || id}-${Date.now().toString(36)}`
    const save = async (data: Buffer, name: string) =>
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
    return Response.json({
      ok: true,
      hero: { id: hero.id, url: hero.url },
      cover: { id: cover.id, url: cover.url },
      parts,
      products: ids.length,
    })
  },
}
