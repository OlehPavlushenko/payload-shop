// Import a Shopify catalog (the JSON from scripts/export-shopify.mjs) into Payload via the Local API:
// collections → categories, product options → variant types/options, products with variants, prices (UAH),
// stock, images (downloaded once into Media, reused on re-runs), HTML descriptions → Lexical, SEO meta.
// Re-runnable: it first clears the catalog (products, variants, variant types/options, categories, and the
// carts/orders/transactions that point at them); users, pages, menus and other media stay.
//
//   pnpm payload run scripts/import-shopify.ts [data/shopify-export.json]
//
// Uses @payloadcms/richtext-lexical (convertHTMLToLexical, editorConfigFactory) and jsdom.
import config from '@payload-config'
import { convertHTMLToLexical, editorConfigFactory } from '@payloadcms/richtext-lexical'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { JSDOM } from 'jsdom'
import { getPayload, type CollectionSlug } from 'payload'

// Shopify collections that are not real categories: the home page pick and "all products by brand".
const SKIP_COLLECTIONS = new Set(['frontpage', 'brands'])
// Shopify doesn't track stock for these products; Payload's storefront needs a number to sell.
const UNTRACKED_STOCK = 100
// Shopify CDN resizes on the fly: keep uploads reasonable (Media has no image sizes yet).
const IMAGE_WIDTH = 1600

type ShopifyImage = { id: string; alt: string | null; image: { url: string; altText: string | null } }
type ShopifyVariant = {
  id: string
  title: string
  sku: string | null
  price: string
  compareAtPrice: string | null
  inventoryQuantity: number
  tracked: boolean
  selectedOptions: { name: string; value: string }[]
  mediaId: string | null
}
type ShopifyProduct = {
  handle: string
  title: string
  status: 'ACTIVE' | 'DRAFT' | 'ARCHIVED'
  descriptionHtml: string
  seo: { title: string | null; description: string | null }
  options: { name: string; values: string[] }[]
  media: ShopifyImage[]
  variants: ShopifyVariant[]
}
type ShopifyCollection = { handle: string; title: string; products: string[] }
type Export = { shop: { name: string; currencyCode: string }; products: ShopifyProduct[]; collections: ShopifyCollection[] }

const file = resolve(process.argv.find((a) => a.endsWith('.json')) ?? 'data/shopify-export.json')
const data: Export = JSON.parse(readFileSync(file, 'utf8'))
if (data.shop.currencyCode !== 'UAH') {
  throw new Error(`Store currency is ${data.shop.currencyCode}; this import expects UAH`)
}

const payload = await getPayload({ config })
const log = (msg: string) => payload.logger.info(msg)
const editorConfig = await editorConfigFactory.default({ config: payload.config })

const toKopecks = (price: string) => Math.round(Number(price) * 100)
const isDefaultOption = (p: ShopifyProduct) =>
  p.options.length === 1 && p.options[0].name === 'Title' && p.options[0].values[0] === 'Default Title'
const plainText = (html: string) =>
  html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()
const metaDescription = (html: string) => {
  const text = plainText(html)
  return text.length <= 160 ? text : text.slice(0, 157).replace(/\s+\S*$/, '') + '…'
}
const stock = (v: ShopifyVariant) => (v.tracked ? Math.max(0, v.inventoryQuantity) : UNTRACKED_STOCK)

const UA: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'ie', ж: 'zh', з: 'z', и: 'y', і: 'i', ї: 'i',
  й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh',
  ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ь: '', ю: 'iu', я: 'ia', "'": '', '’': '', 'ʼ': '',
}
const slugify = (s: string) =>
  [...s.toLowerCase()].map((c) => UA[c] ?? c).join('').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

// 1. Clear the catalog (children first).
const clear: CollectionSlug[] = [
  'transactions', 'orders', 'carts', 'variants', 'products', 'variantOptions', 'variantTypes', 'categories',
]
for (const collection of clear) {
  const { docs } = await payload.delete({ collection, where: { id: { exists: true } }, overrideAccess: true })
  log(`cleared ${collection}: ${docs.length}`)
}

// 2. Categories from collections.
const categoryIdByHandle = new Map<string, number>()
for (const c of data.collections) {
  if (SKIP_COLLECTIONS.has(c.handle) || c.products.length === 0) continue
  const doc = await payload.create({ collection: 'categories', data: { title: c.title, slug: c.handle } })
  categoryIdByHandle.set(c.handle, doc.id)
}
log(`categories: ${categoryIdByHandle.size}`)
const categoriesOf = (handle: string) =>
  data.collections.filter((c) => categoryIdByHandle.has(c.handle) && c.products.includes(handle))
    .map((c) => categoryIdByHandle.get(c.handle)!)

// 3. Variant types (one per option name across the store) and their options.
const typeIdByName = new Map<string, number>()
const optionId = new Map<string, number>() // `${name}\u0000${value}` → id
for (const p of data.products) {
  if (isDefaultOption(p)) continue
  for (const o of p.options) {
    if (!typeIdByName.has(o.name)) {
      const t = await payload.create({ collection: 'variantTypes', data: { label: o.name, name: slugify(o.name) } })
      typeIdByName.set(o.name, t.id)
    }
    for (const value of o.values) {
      const key = `${o.name}\u0000${value}`
      if (optionId.has(key)) continue
      const opt = await payload.create({
        collection: 'variantOptions',
        data: { label: value, value: slugify(value) || value, variantType: typeIdByName.get(o.name)! },
      })
      optionId.set(key, opt.id)
    }
  }
}
log(`variant types: ${typeIdByName.size}, options: ${optionId.size}`)

// 4. Images: one Media doc per Shopify image, named after its id so re-runs reuse the file.
async function mediaFor(img: ShopifyImage, fallbackAlt: string): Promise<number | null> {
  const id = img.id.split('/').pop()
  const url = new URL(img.image.url)
  const ext = (url.pathname.match(/\.(\w+)$/)?.[1] ?? 'jpg').toLowerCase()
  const filename = `shopify-${id}.${ext}`
  const found = await payload.find({ collection: 'media', where: { filename: { equals: filename } }, limit: 1 })
  if (found.docs[0]) return found.docs[0].id
  url.searchParams.set('width', String(IMAGE_WIDTH))
  const res = await fetch(url)
  if (!res.ok) {
    payload.logger.warn(`image ${filename}: HTTP ${res.status}, skipped`)
    return null
  }
  const buffer = Buffer.from(await res.arrayBuffer())
  const doc = await payload.create({
    collection: 'media',
    data: { alt: img.alt || img.image.altText || fallbackAlt },
    file: { data: buffer, mimetype: res.headers.get('content-type') ?? `image/${ext}`, name: filename, size: buffer.length },
  })
  return doc.id
}

// 5. Products and variants.
let created = 0
let variantsCreated = 0
for (const p of data.products) {
  const hasVariants = !isDefaultOption(p)
  const mediaIds = new Map<string, number>()
  for (const img of p.media) {
    const id = await mediaFor(img, p.title)
    if (id) mediaIds.set(img.id, id)
  }

  // A variant's own image belongs to its first option's value (usually the colour).
  const imageOption = new Map<string, number>()
  if (hasVariants) {
    for (const v of p.variants) {
      if (!v.mediaId || imageOption.has(v.mediaId)) continue
      const first = v.selectedOptions[0]
      imageOption.set(v.mediaId, optionId.get(`${first.name}\u0000${first.value}`)!)
    }
  }
  const gallery = p.media
    .filter((m) => mediaIds.has(m.id))
    .map((m) => ({ image: mediaIds.get(m.id)!, variantOption: imageOption.get(m.id) ?? null }))

  const description = p.descriptionHtml
    ? convertHTMLToLexical({ editorConfig, html: p.descriptionHtml, JSDOM })
    : undefined
  const prices = p.variants.map((v) => toKopecks(v.price))
  const firstImage = gallery[0]?.image

  const product = await payload.create({
    collection: 'products',
    depth: 0,
    context: { disableRevalidate: true },
    data: {
      title: p.title,
      slug: p.handle,
      _status: p.status === 'ACTIVE' ? 'published' : 'draft',
      description,
      gallery,
      categories: categoriesOf(p.handle),
      enableVariants: hasVariants,
      variantTypes: hasVariants ? p.options.map((o) => typeIdByName.get(o.name)!) : [],
      priceInUAHEnabled: true,
      priceInUAH: Math.min(...prices),
      inventory: hasVariants ? 0 : stock(p.variants[0]),
      meta: {
        title: p.seo.title || p.title,
        description: p.seo.description || metaDescription(p.descriptionHtml),
        image: firstImage,
      },
    },
  })
  created++

  if (hasVariants) {
    for (const v of p.variants) {
      await payload.create({
        collection: 'variants',
        depth: 0,
        data: {
          product: product.id,
          options: v.selectedOptions.map((o) => optionId.get(`${o.name}\u0000${o.value}`)!),
          priceInUAHEnabled: true,
          priceInUAH: toKopecks(v.price),
          inventory: stock(v),
          _status: p.status === 'ACTIVE' ? 'published' : 'draft',
        },
      })
      variantsCreated++
    }
  }
  log(`${created}/${data.products.length} ${p.handle}${hasVariants ? ` (${p.variants.length} variants)` : ''}`)
}

log(`done: ${created} products, ${variantsCreated} variants, ${categoryIdByHandle.size} categories from ${data.shop.name}`)
process.exit(0)
