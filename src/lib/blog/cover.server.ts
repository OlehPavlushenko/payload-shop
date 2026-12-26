// Blog covers drawn from the shop itself: the article's products (their catalogue photos, cropped and faded into the
// colour, so no frames) standing big on the topic's colour with a soft light. renderCover() returns a JPEG of any size:
// the post's wide main picture (1920×1080, up to three products side by side) and its 4:3 list cover (1440×1080, the
// lead product only, so it still reads in a 90 px thumbnail). coverParts() picks the colour: the home page's category
// tile of the first product's section (Pages «home» → categoryTiles tint), else a calm green. Uses sharp; no text on
// the picture (cards show the title), no AI.
import fs from 'node:fs/promises'
import path from 'node:path'

import type { Payload } from 'payload'
import sharp from 'sharp'

export type CoverParts = { tint: string }
const DEFAULT: CoverParts = { tint: '#e9efe4' }
// The same folder as collections/Media (FILES_DIR: a shop with its own files beside another one)
const MEDIA_DIR = path.resolve(process.env.FILES_DIR || process.cwd(), 'public/media')

const idOf = (v: unknown) => (v && typeof v === 'object' ? (v as { id: number }).id : (v as number))

/** The colour for products: the home tile of the section the first of them is in. */
export async function coverParts(payload: Payload, productIds: number[]): Promise<CoverParts> {
  if (!productIds.length) return DEFAULT
  const [home, product, cats] = await Promise.all([
    payload.find({
      collection: 'pages',
      where: { slug: { equals: 'home' } },
      depth: 0,
      limit: 1,
      overrideAccess: true,
    }),
    payload
      .findByID({
        collection: 'products',
        id: productIds[0],
        depth: 0,
        overrideAccess: true,
        select: { categories: true },
      })
      .catch(() => null),
    payload.find({
      collection: 'categories',
      pagination: false,
      depth: 0,
      overrideAccess: true,
      select: { parent: true },
    }),
  ])
  const tiles = (home.docs[0]?.layout ?? [])
    .filter((b) => b.blockType === 'categoryTiles')
    .flatMap(
      (b) =>
        (b as { tiles?: { category?: unknown; tint?: string | null; icon?: string | null }[] })
          .tiles ?? [],
    )
  const byCategory = new Map(tiles.map((t) => [idOf(t.category), t]))
  const parentOf = new Map(cats.docs.map((c) => [c.id, idOf(c.parent)]))
  // The product's categories and their parents, nearest first
  for (const c of (product?.categories ?? []).map(idOf)) {
    let id: number | undefined = c
    for (let i = 0; id && i < 5; i++, id = parentOf.get(id)) {
      const t = byCategory.get(id)
      if (t?.tint) return { tint: t.tint }
    }
  }
  return DEFAULT
}

/** The first photo file of each product (its card picture), as data for the cover. */
export async function productPhotos(payload: Payload, productIds: number[]): Promise<Buffer[]> {
  const out: Buffer[] = []
  for (const id of productIds.slice(0, 3)) {
    const p = await payload
      .findByID({
        collection: 'products',
        id,
        depth: 1,
        overrideAccess: true,
        select: { gallery: true },
      })
      .catch(() => null)
    const image = p?.gallery
      ?.map((g) => g.image)
      .find((m) => m && typeof m === 'object' && (m as { filename?: string }).filename) as
      { filename: string } | undefined
    if (!image) continue
    const file = await fs
      .readFile(path.join(MEDIA_DIR, path.basename(image.filename)))
      .catch(() => null)
    if (file)
      out.push(
        await sharp(file)
          .resize(1400, 1400, { fit: 'cover', withoutEnlargement: true })
          .png()
          .toBuffer(),
      )
  }
  return out
}

/** The catalogue photos' backdrop (scripts/packshot-backdrop.mjs), to divide it out. */
const BACKDROP = `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000"><defs><radialGradient id="g" cx="50%" cy="42%" r="75%"><stop offset="0" stop-color="#f7f5ef"/><stop offset="1" stop-color="#e7e3d8"/></radialGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`
let backdrop: Promise<Buffer> | null = null

/** A product photo (1000² on the shop's light backdrop) as a layer `h` px tall: the backdrop divided out (it turns
 *  white, the product and its shadow stay), cropped around the product, the edges faded to white. Multiplied onto
 *  the colour, white disappears: the product stands on the colour without a frame. */
async function productLayer(
  photo: Buffer,
  h: number,
): Promise<{ data: Buffer; w: number; h: number }> {
  const S = 1000
  backdrop ??= sharp(Buffer.from(BACKDROP)).removeAlpha().raw().toBuffer()
  const [px, bd] = await Promise.all([
    sharp(photo).resize(S, S, { fit: 'cover' }).removeAlpha().raw().toBuffer(),
    backdrop,
  ])
  const flat = Buffer.alloc(px.length)
  for (let i = 0; i < px.length; i++)
    flat[i] = Math.min(255, Math.round((px[i] * 255) / Math.max(1, bd[i])))
  // The product sits within 15–85 % across and 12–86 % down (plus its shadow): keep a margin around it
  const crop = { left: 50, top: 40, width: 900, height: 900 }
  const w = Math.round((h * crop.width) / crop.height)
  const rgb = await sharp(flat, { raw: { width: S, height: S, channels: 3 } })
    .extract(crop)
    .resize(w, h, { kernel: 'lanczos3' })
    .raw()
    .toBuffer()
  const inset = Math.round(h * 0.035)
  const mask = await sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="#000"/><rect x="${inset}" y="${inset}" width="${w - inset * 2}" height="${h - inset * 2}" rx="${inset * 3}" fill="#fff"/></svg>`,
    ),
  )
    .blur(inset * 0.8)
    .extractChannel(0)
    .raw()
    .toBuffer()
  for (let i = 0; i < w * h; i++) {
    const m = mask[i] / 255
    for (let c = 0; c < 3; c++) rgb[i * 3 + c] = Math.round(rgb[i * 3 + c] * m + 255 * (1 - m))
  }
  const data = await sharp(rgb, { raw: { width: w, height: h, channels: 3 } })
    .png()
    .toBuffer()
  return { data, w, h }
}

/** Whether a photo stands on the shop's light backdrop or on white (suppliers' photos): so are its edges all the way
 *  round. Both vanish when the photo is multiplied onto the colour. */
async function isPackshot(photo: Buffer): Promise<boolean> {
  const N = 40
  const small = (b: Buffer) =>
    sharp(b).resize(N, N, { fit: 'fill' }).flatten({ background: '#fff' }).raw().toBuffer()
  const [px, bd] = await Promise.all([small(photo), small(Buffer.from(BACKDROP))])
  let off = 0
  let edge = 0
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      if (x > 1 && x < N - 2 && y > 1 && y < N - 2) continue
      edge++
      const i = (y * N + x) * 3
      const rgb = [0, 1, 2]
      const white = rgb.every((c) => px[i + c] >= 243)
      if (!white && rgb.some((c) => Math.abs(px[i + c] - bd[i + c]) > 12)) off++
    }
  return off / edge < 0.1
}

/** Photos with a scene behind the product (a kitchen, a hand, a cloth): they can't stand on the colour, so each is a
 *  card with round corners in a row; the squarer list cover is the lead photo edge to edge. */
async function sceneCover(photos: Buffer[], tint: string, W: number, H: number): Promise<Buffer> {
  if (W / H <= 1.5)
    return sharp(photos[0])
      .resize(W, H, { fit: 'cover' })
      .jpeg({ quality: 88, mozjpeg: true })
      .toBuffer()
  const shown = photos.slice(0, 3)
  const pad = Math.round(H * 0.075)
  const gap = Math.round(H * 0.045)
  const h = H - pad * 2
  const w = Math.min(h, Math.round((W - pad * 2 - gap * (shown.length - 1)) / shown.length))
  const round = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" rx="${Math.round(H * 0.04)}"/></svg>`,
  )
  const left = Math.round((W - w * shown.length - gap * (shown.length - 1)) / 2)
  const cards = await Promise.all(
    shown.map(async (p, i) => ({
      input: await sharp(p)
        .resize(w, h, { fit: 'cover' })
        .composite([{ input: round, blend: 'dest-in' }])
        .png()
        .toBuffer(),
      left: left + i * (w + gap),
      top: pad,
    })),
  )
  return sharp({ create: { width: W, height: H, channels: 3, background: tint } })
    .composite(cards)
    .jpeg({ quality: 88, mozjpeg: true })
    .toBuffer()
}

/** One cover picture: up to three product photos on the colour of `parts`, big and without frames. A wide picture
 *  (main photo) shows them side by side, the lead one in the middle; a squarer one (list cover, often cut to a
 *  square in small thumbnails) shows only the lead product, as large as fits. Photos with a scene: sceneCover. */
export async function renderCover(
  photos: Buffer[],
  parts: CoverParts,
  width: number,
  height: number,
): Promise<Buffer> {
  const W = width
  const H = height
  if (!(await Promise.all(photos.map(isPackshot))).every(Boolean))
    return sceneCover(photos, parts.tint, W, H)
  const wide = W / H > 1.5
  const shown = wide ? photos.slice(0, 3) : photos.slice(0, 1)
  const n = shown.length
  // Lead product in the middle, the others at the sides (drawn first)
  const slots =
    n <= 1
      ? [{ h: 0.86, x: 0.5 }]
      : n === 2
        ? [
            { h: 0.84, x: 0.3 },
            { h: 0.84, x: 0.7 },
          ]
        : [
            { h: 0.9, x: 0.5 },
            { h: 0.7, x: 0.2 },
            { h: 0.7, x: 0.8 },
          ]
  const layers = await Promise.all(shown.map((p, i) => productLayer(p, Math.round(H * slots[i].h))))
  const order = n === 3 ? [1, 2, 0] : layers.map((_, i) => i)
  const bg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
<defs><radialGradient id="light" cx="0.5" cy="0.42" r="0.75"><stop offset="0" stop-color="#ffffff" stop-opacity="0.55"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient></defs>
<rect width="${W}" height="${H}" fill="${parts.tint}"/><rect width="${W}" height="${H}" fill="url(#light)"/></svg>`
  return sharp(Buffer.from(bg))
    .composite(
      order.map((i) => {
        const l = layers[i]
        // Products stand on one line: the bottoms meet a little above the bottom edge
        return {
          input: l.data,
          left: Math.round(W * slots[i].x - l.w / 2),
          top: Math.round(H * (n <= 1 ? 0.96 : 0.99) - l.h),
          blend: 'multiply' as const,
        }
      }),
    )
    .jpeg({ quality: 88, mozjpeg: true })
    .toBuffer()
}
