// New products from a supplier's price list («Створювати нові товари з прайсу чернетками» on the supplier): the rows
// that match nothing in the shop become DRAFT products — title, SKU, our price by the supplier's rule, stock,
// description (HTML or text → the product editor's rich text), up to 5 photos downloaded into Media, and the
// categories / brand whose names already exist in the shop. A person checks and publishes them; nothing appears on the
// site by itself. At most MAX_NEW per run (the rest come next run); a row needs a name and a price, and is skipped
// when a product with the same name or SKU exists. Used by ./sync.server (plan + apply). Uses sharp, richtext-lexical
// convertHTMLToLexical + jsdom, collections/Products/features and the Payload Local API. Server only.
import { convertHTMLToLexical, editorConfigFactory } from '@payloadcms/richtext-lexical'
import { safeFetch } from '@/lib/safeFetch.server'
import { JSDOM } from 'jsdom'
import type { Payload } from 'payload'
import sharp from 'sharp'

import { productContentFeatures } from '@/collections/Products/features'

import type { SupplierRow } from './parse.server'

export const MAX_NEW = 50
const MAX_PHOTOS = 5
const MAX_PHOTO_BYTES = 10 * 1024 * 1024

/** A row the plan will create, as the preview shows it (price in kopecks). */
export type NewProduct = {
  sku: string | null
  name: string
  price: number
  stock: number
  photos: number
  categories: string[]
  row: SupplierRow
}

const norm = (s?: string | null) =>
  String(s ?? '')
    .toLowerCase()
    .replace(/[\s ]+/g, ' ')
    .replace(/[«»"'’ʼ]/g, '')
    .trim()

/** The shop's categories and brands by lower-cased title, to put a new product where its names already are. */
export async function categoryIndex(
  payload: Payload,
): Promise<Map<string, { id: number; title: string }>> {
  const { docs } = await payload.find({
    collection: 'categories',
    pagination: false,
    depth: 0,
    overrideAccess: true,
    select: { title: true },
  })
  return new Map(docs.map((c) => [norm(c.title), { id: c.id, title: c.title }]))
}

/** Photo → a Media id (null when it can't be fetched or isn't an image). `checkUrl` refuses private addresses;
 * `fileName` for photos whose address says nothing («…/original»). */
export async function photo(
  payload: Payload,
  url: string,
  alt: string,
  checkUrl: (u: string) => Promise<URL>,
  fileName?: string,
): Promise<number | null> {
  try {
    // Every redirect is checked too, the body stops at MAX_PHOTO_BYTES (lib/safeFetch.server)
    const {
      buf,
      url: u,
      status,
    } = await safeFetch(url, {
      check: checkUrl,
      maxBytes: MAX_PHOTO_BYTES,
      timeoutMs: 20_000,
      userAgent: 'ShopPriceSync/1.0',
    })
    if (status >= 400 || !buf.length) return null
    // Any image the supplier sends → a JPEG no bigger than 1600 px (also proves it is an image)
    const data = await sharp(buf)
      .rotate()
      .resize(1600, 1600, { fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#ffffff' })
      .jpeg({ quality: 86 })
      .toBuffer()
    const name =
      (fileName || u.pathname.split('/').pop() || 'photo')
        .replace(/\.[a-z0-9]+$/i, '')
        .replace(/[^a-z0-9_-]+/gi, '-')
        .slice(0, 60) || 'photo'
    const doc = await payload.create({
      collection: 'media',
      data: { alt },
      file: { data, mimetype: 'image/jpeg', name: `${name}.jpg`, size: data.length },
      overrideAccess: true,
    })
    return doc.id
  } catch {
    return null
  }
}

/** The supplier's description (HTML or plain text) → the product editor's rich text. */
export async function richText(payload: Payload, raw: string | null | undefined) {
  const t = String(raw ?? '').trim()
  if (!t) return undefined
  const html = /<[a-z][\s\S]*>/i.test(t)
    ? t
    : t
        .split(/\n{2,}|\r\n\r\n/)
        .map(
          (p) =>
            `<p>${p.replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' })[c]!)}</p>`,
        )
        .join('')
  const editorConfig = await editorConfigFactory.fromFeatures({
    config: payload.config,
    features: ({ rootFeatures }) => productContentFeatures(rootFeatures),
  })
  return convertHTMLToLexical({ editorConfig, html, JSDOM })
}

/** Creates one draft product. Returns its id. */
export async function createDraft(
  payload: Payload,
  p: NewProduct,
  cats: Map<string, { id: number }>,
  checkUrl: (u: string) => Promise<URL>,
): Promise<number> {
  const gallery: { image: number }[] = []
  for (const url of [...new Set(p.row.pictures ?? [])].slice(0, MAX_PHOTOS)) {
    const id = await photo(payload, url, p.name, checkUrl)
    if (id) gallery.push({ image: id })
  }
  const categories = [p.row.category, p.row.vendor]
    .map((n) => cats.get(norm(n))?.id)
    .filter((x): x is number => !!x)
  const doc = await payload.create({
    collection: 'products',
    draft: true,
    overrideAccess: true,
    context: { supplierSync: true, disableRevalidate: true },
    data: {
      _status: 'draft',
      title: p.name,
      sku: p.sku ?? undefined,
      priceInUAH: p.price,
      priceInUAHEnabled: true,
      inventory: p.stock,
      ...(gallery.length ? { gallery } : {}),
      ...(categories.length ? { categories: [...new Set(categories)] } : {}),
      description: (await richText(payload, p.row.description)) as never,
    } as never,
  })
  return doc.id
}
