// Import a Shopify store (the JSON from scripts/export-shopify.mjs) into Payload via the Local API:
// collections → categories, product options → variant types/options, products with variants, prices (UAH),
// stock, old prices, SKUs, images (downloaded once into Media, reused on re-runs), HTML descriptions → Lexical,
// SEO meta, the landing (bioharmony.landing) and FAQ (bioharmony.faq) metafields, category images/descriptions,
// discount codes;
// blog articles → posts; pages that have text → pages (empty ones are built from theme sections in Shopify
// and have nothing to import); Shopify links (/collections, /blogs, /pages) are rewritten to ours;
// a «Блог» item is added to the header menu.
// Re-runnable: it first clears the catalog (products, variants, variant types/options, categories, and the
// carts/orders/transactions that point at them) and the posts; imported pages are replaced by slug;
// users, other pages, menus and other media stay.
//
//   pnpm payload run scripts/import-shopify.ts [data/shopify-export.json]
//
// Uses @payloadcms/richtext-lexical (convertHTMLToLexical, editorConfigFactory) and jsdom.
import config from '@payload-config'
import {
  convertHTMLToLexical,
  editorConfigFactory,
  HeadingFeature,
} from '@payloadcms/richtext-lexical'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { JSDOM } from 'jsdom'
import { getPayload, type CollectionSlug } from 'payload'

import { postContentFeatures } from '../src/collections/Posts/features'
import { guessFilters } from '../src/lib/productFilters'
import type { Product } from '../src/payload-types'
import { acquireImportLock } from './lib/importLock'
import { applyCollectionOrder } from './lib/collection-order'
import { rewriteShopifyLinks } from './lib/shopify-links'

// Shopify collections that are not real categories: the home page pick and "all products by brand".
const SKIP_COLLECTIONS = new Set(['frontpage', 'brands'])
// Shopify doesn't track stock for these products; Payload's storefront needs a number to sell.
const UNTRACKED_STOCK = 100
// Shopify CDN resizes on the fly: keep uploads reasonable (Media has no image sizes yet).
const IMAGE_WIDTH = 1600

type ShopifyImage = {
  id: string
  alt: string | null
  image: { url: string; altText: string | null }
}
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
  productType?: string
  descriptionHtml: string
  seo: { title: string | null; description: string | null }
  options: { name: string; values: string[] }[]
  media: ShopifyImage[]
  variants: ShopifyVariant[]
  landing?: Landing | null
  faq?: { question: string; answer: string }[]
}
type Landing = {
  subtitle?: string
  volume?: string
  purpose?: string
  benefits?: string[]
  usage?: string[]
  actives?: { name: string; text?: string[] | string }[]
  composition?: string[]
  results?: string[]
  free_from?: string[]
  cautions?: string[]
  tips?: string[]
  storage?: string[]
  source?: string
}
type ShopifyCollection = {
  handle: string
  title: string
  products: string[]
  descriptionHtml?: string
  image?: { url: string; altText: string | null } | null
}
type ShopifyArticle = {
  handle: string
  title: string
  body: string
  summary: string | null
  publishedAt: string | null
  isPublished: boolean
  author: { name: string } | null
  tags?: string[]
  image: { url: string; altText: string | null } | null
}
type ShopifyPage = { handle: string; title: string; body: string; isPublished: boolean }
type Export = {
  shop: { name: string; currencyCode: string }
  products: ShopifyProduct[]
  collections: ShopifyCollection[]
  articles?: ShopifyArticle[]
  discounts?: {
    code: string
    title: string
    active: boolean
    type: 'percentage' | 'fixed' | 'freeShipping'
    percent: number | null
    amount: string | null
    minSubtotal: string | null
    startsAt: string | null
    endsAt: string | null
    usageLimit: number | null
    oncePerCustomer: boolean
  }[]
  pages?: ShopifyPage[]
}

const file = resolve(process.argv.find((a) => a.endsWith('.json')) ?? 'data/shopify-export.json')
const data: Export = JSON.parse(readFileSync(file, 'utf8'))
if (data.shop.currencyCode !== 'UAH') {
  throw new Error(`Store currency is ${data.shop.currencyCode}; this import expects UAH`)
}

acquireImportLock('shopify:import')
const payload = await getPayload({ config })
const log = (msg: string) => payload.logger.info(msg)
const editorConfig = await editorConfigFactory.default({ config: payload.config })
// Posts, the pages' Content block and the hero all allow headings on top of the root features.
const postEditorConfig = await editorConfigFactory.fromFeatures({
  config: payload.config,
  features: ({ rootFeatures }) => postContentFeatures(rootFeatures),
})
const heroEditorConfig = await editorConfigFactory.fromFeatures({
  config: payload.config,
  features: ({ rootFeatures }) => [
    ...rootFeatures,
    HeadingFeature({ enabledHeadingSizes: ['h1'] }),
  ],
})
const noRevalidate = { disableRevalidate: true }

// Shopify storefront links → ours (see scripts/lib/shopify-links.ts).
const categoryHandles = new Set(
  data.collections
    .filter((c) => !SKIP_COLLECTIONS.has(c.handle) && c.products.length)
    .map((c) => c.handle),
)
const rewriteLinks = (html: string) => rewriteShopifyLinks(html, categoryHandles)
const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const toKopecks = (price: string) => Math.round(Number(price) * 100)
const isDefaultOption = (p: ShopifyProduct) =>
  p.options.length === 1 &&
  p.options[0].name === 'Title' &&
  p.options[0].values[0] === 'Default Title'
const plainText = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
const metaDescription = (html: string) => {
  const text = plainText(html)
  return text.length <= 160 ? text : text.slice(0, 157).replace(/\s+\S*$/, '') + '…'
}
/** The old price in kopecks when it is above the price (a real sale), else null. */
const compareAt = (v: ShopifyVariant) =>
  v.compareAtPrice && Number(v.compareAtPrice) > Number(v.price)
    ? toKopecks(v.compareAtPrice)
    : null
// bioharmony.landing (JSON) → the products' `landing` group; arrays of strings become rows of { text }.
const rows = (list?: string[]) => (list ?? []).filter(Boolean).map((text) => ({ text }))
const landingOf = (l?: Landing | null) =>
  l
    ? {
        subtitle: l.subtitle || null,
        volume: l.volume || null,
        purpose: l.purpose || null,
        benefits: rows(l.benefits),
        usage: rows(l.usage),
        actives: (l.actives ?? [])
          .filter((a) => a.name)
          .map((a) => ({
            name: a.name,
            text: Array.isArray(a.text) ? a.text.join('\n\n') : a.text || null,
          })),
        composition: rows(l.composition),
        results: rows(l.results),
        freeFrom: rows(l.free_from),
        cautions: rows(l.cautions),
        tips: rows(l.tips),
        storage: rows(l.storage),
        source: l.source || null,
      }
    : undefined
const stock = (v: ShopifyVariant) =>
  v.tracked ? Math.max(0, v.inventoryQuantity) : UNTRACKED_STOCK

const UA: Record<string, string> = {
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'h',
  ґ: 'g',
  д: 'd',
  е: 'e',
  є: 'ie',
  ж: 'zh',
  з: 'z',
  и: 'y',
  і: 'i',
  ї: 'i',
  й: 'i',
  к: 'k',
  л: 'l',
  м: 'm',
  н: 'n',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  у: 'u',
  ф: 'f',
  х: 'kh',
  ц: 'ts',
  ч: 'ch',
  ш: 'sh',
  щ: 'shch',
  ь: '',
  ю: 'iu',
  я: 'ia',
  "'": '',
  '’': '',
  ʼ: '',
}
const slugify = (s: string) =>
  [...s.toLowerCase()]
    .map((c) => UA[c] ?? c)
    .join('')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

// 1. Clear the catalog (children first) and the posts.
const clear: CollectionSlug[] = [
  'transactions',
  'orders',
  'carts',
  'variants',
  'products',
  'variantOptions',
  'variantTypes',
  'categories',
  'posts',
  'discounts',
]
for (const collection of clear) {
  const { docs } = await payload.delete({
    collection,
    where: { id: { exists: true } },
    overrideAccess: true,
    context: noRevalidate,
  })
  log(`cleared ${collection}: ${docs.length}`)
}

// 2. Categories from collections.
const categoryIdByHandle = new Map<string, number>()
for (const c of data.collections) {
  if (SKIP_COLLECTIONS.has(c.handle) || c.products.length === 0) continue
  const image = c.image
    ? await mediaFor(
        { id: '', alt: c.image.altText, image: { url: c.image.url, altText: c.image.altText } },
        c.title,
      )
    : null
  const doc = await payload.create({
    collection: 'categories',
    data: {
      title: c.title,
      slug: c.handle,
      image,
      description: c.descriptionHtml ? plainText(c.descriptionHtml) || null : null,
    },
  })
  categoryIdByHandle.set(c.handle, doc.id)
}
log(`categories: ${categoryIdByHandle.size}`)
const categoriesOf = (handle: string) =>
  data.collections
    .filter((c) => categoryIdByHandle.has(c.handle) && c.products.includes(handle))
    .map((c) => categoryIdByHandle.get(c.handle)!)

// 3. Variant types (one per option name across the store) and their options.
const typeIdByName = new Map<string, number>()
const optionId = new Map<string, number>() // `${name}\u0000${value}` → id
for (const p of data.products) {
  if (isDefaultOption(p)) continue
  for (const o of p.options) {
    if (!typeIdByName.has(o.name)) {
      const t = await payload.create({
        collection: 'variantTypes',
        data: { label: o.name, name: slugify(o.name) },
      })
      typeIdByName.set(o.name, t.id)
    }
    for (const value of o.values) {
      const key = `${o.name}\u0000${value}`
      if (optionId.has(key)) continue
      const opt = await payload.create({
        collection: 'variantOptions',
        data: {
          label: value,
          value: slugify(value) || value,
          variantType: typeIdByName.get(o.name)!,
        },
      })
      optionId.set(key, opt.id)
    }
  }
}
log(`variant types: ${typeIdByName.size}, options: ${optionId.size}`)

// 4. Images: one Media doc per Shopify image, named after its id (or its URL path when it has no id)
// so re-runs reuse the file.
async function mediaFor(img: ShopifyImage, fallbackAlt: string): Promise<number | null> {
  const url = new URL(img.image.url)
  const id = img.id
    ? img.id.split('/').pop()
    : createHash('sha1').update(url.pathname).digest('hex').slice(0, 12)
  const ext = (url.pathname.match(/\.(\w+)$/)?.[1] ?? 'jpg').toLowerCase()
  const filename = `shopify-${id}.${ext}`
  const found = await payload.find({
    collection: 'media',
    where: { filename: { equals: filename } },
    limit: 1,
  })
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
    file: {
      data: buffer,
      mimetype: res.headers.get('content-type') ?? `image/${ext}`,
      name: filename,
      size: buffer.length,
    },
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
    ? convertHTMLToLexical({ editorConfig, html: rewriteLinks(p.descriptionHtml), JSDOM })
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
      compareAtPriceInUAH: hasVariants ? null : compareAt(p.variants[0]),
      sku: hasVariants ? null : p.variants[0].sku || null,
      landing: landingOf(p.landing),
      // Catalogue filters guessed from the texts (src/lib/productFilters); editable in the admin.
      ...(guessFilters(
        [
          p.title,
          p.productType,
          ...data.collections.filter((c) => c.products.includes(p.handle)).map((c) => c.title),
        ].join(' · '),
        [plainText(p.descriptionHtml), p.landing?.purpose].join(' · '),
      ) as Pick<Product, 'form' | 'purpose' | 'features'>),
      faq: (p.faq ?? []).filter((q) => q.question && q.answer),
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
          compareAtPriceInUAH: compareAt(v),
          sku: v.sku || null,
          _status: p.status === 'ACTIVE' ? 'published' : 'draft',
        },
      })
      variantsCreated++
    }
  }
  log(
    `${created}/${data.products.length} ${p.handle}${hasVariants ? ` (${p.variants.length} variants)` : ''}`,
  )
}

log(`products: ${created}, variants: ${variantsCreated}`)

// 5b. Discount codes (DEMO10, PRIVIT10, the spin-wheel codes…).
let discountsCreated = 0
for (const d of data.discounts ?? []) {
  await payload.create({
    collection: 'discounts',
    data: {
      code: d.code,
      title: d.title,
      active: d.active,
      type: d.type,
      percent: d.percent,
      amount: d.amount ? toKopecks(d.amount) : null,
      minSubtotal: d.minSubtotal ? toKopecks(d.minSubtotal) : null,
      startsAt: d.startsAt,
      endsAt: d.endsAt,
      usageLimit: d.usageLimit,
      oncePerCustomer: d.oncePerCustomer,
    },
  })
  discountsCreated++
}
log(`discounts: ${discountsCreated}`)

// 6. Blog articles → posts.
let postsCreated = 0
for (const a of data.articles ?? []) {
  const heroImage = a.image
    ? await mediaFor(
        { id: '', alt: a.image.altText, image: { url: a.image.url, altText: a.image.altText } },
        a.title,
      )
    : null
  const excerpt = a.summary ? plainText(a.summary) : metaDescription(a.body)
  await payload.create({
    collection: 'posts',
    depth: 0,
    context: noRevalidate,
    data: {
      title: a.title,
      slug: a.handle,
      _status: a.isPublished ? 'published' : 'draft',
      publishedAt: a.publishedAt ?? undefined,
      authorName: a.author?.name ?? undefined,
      tags: a.tags?.length ? a.tags : undefined,
      heroImage,
      excerpt,
      content: convertHTMLToLexical({
        editorConfig: postEditorConfig,
        html: rewriteLinks(a.body),
        JSDOM,
      }),
      meta: { title: a.title, description: excerpt.slice(0, 160), image: heroImage },
    },
  })
  postsCreated++
}
log(`posts: ${postsCreated}`)

// 7. Pages that have text → pages (title in a low-impact hero, the body in one full-width Content block).
let pagesImported = 0
for (const pg of data.pages ?? []) {
  if (!plainText(pg.body)) continue
  await payload.delete({
    collection: 'pages',
    where: { slug: { equals: pg.handle } },
    overrideAccess: true,
    context: noRevalidate,
  })
  await payload.create({
    collection: 'pages',
    depth: 0,
    context: noRevalidate,
    data: {
      title: pg.title,
      slug: pg.handle,
      _status: pg.isPublished ? 'published' : 'draft',
      hero: {
        type: 'lowImpact',
        richText: convertHTMLToLexical({
          editorConfig: heroEditorConfig,
          html: `<h1>${escapeHtml(pg.title)}</h1>`,
          JSDOM,
        }),
      },
      layout: [
        {
          blockType: 'content',
          columns: [
            {
              size: 'full',
              richText: convertHTMLToLexical({
                editorConfig: postEditorConfig,
                html: rewriteLinks(pg.body),
                JSDOM,
              }),
            },
          ],
        },
      ],
      meta: { title: pg.title, description: metaDescription(pg.body) },
    },
  })
  pagesImported++
}
const emptyPages = (data.pages ?? []).filter((pg) => !plainText(pg.body)).map((pg) => pg.handle)
log(
  `pages: ${pagesImported}${emptyPages.length ? ` (no text, skipped: ${emptyPages.join(', ')})` : ''}`,
)

// 8. «Блог» in the header menu, once.
if (postsCreated) {
  const header = await payload.findGlobal({ slug: 'header', depth: 0 })
  const navItems = header.navItems ?? []
  if (!navItems.some((item) => item.link?.url === '/blog')) {
    await payload.updateGlobal({
      slug: 'header',
      context: noRevalidate,
      data: { navItems: [...navItems, { link: { type: 'custom', url: '/blog', label: 'Блог' } }] },
    })
    log('header menu: added «Блог»')
  }
}

// 9. Ask the running storefront to drop its caches (menu, catalog, blog, pages). Writes above skip
// Next's revalidation because this script runs outside Next.
const serverUrl = process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000'
try {
  const res = await fetch(`${serverUrl}/next/revalidate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-revalidate-secret': process.env.PAYLOAD_SECRET ?? '',
    },
    body: JSON.stringify({ tags: ['global_header', 'global_footer'], paths: ['/'] }),
  })
  log(res.ok ? 'storefront caches cleared' : `storefront revalidate: HTTP ${res.status}`)
} catch {
  payload.logger.warn(`storefront at ${serverUrl} not reachable; its caches refresh on restart`)
}

log(
  `done: ${data.shop.name} →${categoryIdByHandle.size} categories, ${created} products, ${postsCreated} posts, ${pagesImported} pages`,
)
await applyCollectionOrder(payload, data.collections ?? [], { disableRevalidate: true }).then((n) =>
  log(`collection order: ${n} categories`),
)
process.exit(0)
