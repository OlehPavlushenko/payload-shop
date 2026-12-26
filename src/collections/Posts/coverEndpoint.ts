// Blog post endpoints for «Обкладинка з товарів» (components/admin/BlogCover), content managers only:
// - GET  /api/posts/cover-options — the colours to offer: the home page's category tiles first, then a few calm extras;
// - POST /api/posts/:id/cover { tint? } — takes up to 3 products the SAVED article mentions (its «Товари»
//   blocks first, then /products/… links), draws the wide main picture (1920×1080) and the 4:3 list cover (1440×1080)
//   with lib/blog/articleCover.server, saves both to Media and returns their ids for the form (the post itself is not saved).
//   Without tint: the colour of the home tile of the first product's section.
// Uses lib/api.server (fail, jsonBody, routeId), access/roles and the Payload Local API.
import type { Endpoint } from 'payload'

import { can } from '@/access/roles'
import { fail, jsonBody, routeId } from '@/lib/api.server'
import { drawCovers } from '@/lib/blog/articleCover.server'

const EXTRA_TINTS = ['#ece6f3', '#e6ece4', '#f3ece4', '#e4e9f2']
const HEX = /^#[0-9a-f]{6}$/i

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

    const drawn = await drawCovers(
      req,
      post,
      typeof body.tint === 'string' && HEX.test(body.tint) ? body.tint : undefined,
    )
    if (!drawn)
      return fail(
        'У статті немає товарів: додайте блок «Товари» або посилання на товар і збережіть статтю',
        400,
      )
    const { hero, cover, parts, products } = drawn
    return Response.json({
      ok: true,
      hero: { id: hero.id, url: hero.url },
      cover: { id: cover.id, url: cover.url },
      parts,
      products,
    })
  },
}
