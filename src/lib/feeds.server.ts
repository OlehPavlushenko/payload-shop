// Product feeds for marketplaces and ads: one loader of the published catalogue (products and their variants as
// flat offers: price, old price, stock, photos, brand, category, plain-text and HTML description, options as params)
// and two writers on top of it — Google Merchant RSS 2.0 with the g: namespace (Meta's Facebook/Instagram catalogue
// reads the same file) and YML (yml_catalog) for Rozetka and Prom. Marketplace categories come from the category's
// «Категорії маркетплейсів» (or the nearest parent's): g:google_product_category, Prom portal_category_id, Rozetka rz_id. Served by src/app/(app)/feeds/*/route.ts, cached
// an hour. Prices are stored in kopecks; URLs are absolute (NEXT_PUBLIC_SERVER_URL). Uses the Payload Local API with
// public access (drafts stay out). Server only.
import { KYIV_TZ } from '@/lib/dates'
import configPromise from '@payload-config'
import { getPayload } from 'payload'

import type { Category, Media, Product, Variant, VariantOption, VariantType } from '@/payload-types'
import { categoryPath } from '@/lib/categoryPath'
import { absUrl, siteName } from '@/lib/seo'
import { getStoreAccess } from '@/lib/storeAccess.server'

export type FeedOffer = {
  id: string
  groupId: string | null
  title: string
  /** Google Shopping / Meta title: the product's «Назва для Google Shopping» or brand + name + what it is + volume. */
  shoppingTitle: string
  text: string
  html: string
  url: string
  images: string[]
  price: number
  oldPrice: number | null
  quantity: number
  brand: string | null
  sku: string | null
  categoryId: number | null
  categoryPath: string[]
  /** Google product taxonomy id of the main category (or its nearest parent with one). */
  googleCategory: number | null
  /** Prom portal_category_id, the same way. */
  promCategory: string | null
  params: { name: string; value: string }[]
}

export type FeedCategory = {
  id: number
  parentId: number | null
  title: string
  url: string
  /** Rozetka rz_id (own or inherited). */ rozetkaId: string | null
}

type LexNode = { type?: string; text?: string; children?: LexNode[]; tag?: string }

/** Lexical rich text → paragraphs of plain text (headings and list items become their own paragraphs). */
function lexicalParagraphs(value: unknown): string[] {
  const root = (value as { root?: LexNode } | null)?.root
  if (!root) return []
  const text = (n: LexNode): string =>
    n.type === 'linebreak' ? '\n' : (n.text ?? '') + (n.children ?? []).map(text).join('')
  const out: string[] = []
  const walk = (n: LexNode) => {
    if (n.type === 'list') return (n.children ?? []).forEach(walk)
    if (
      n.type === 'listitem' ||
      n.type === 'paragraph' ||
      n.type === 'heading' ||
      n.type === 'quote'
    ) {
      const t = text(n)
        .replace(/[ \t]+/g, ' ')
        .trim()
      if (t) out.push(n.type === 'listitem' ? `• ${t}` : t)
      return
    }
    ;(n.children ?? []).forEach(walk)
  }
  walk(root)
  return out
}

const escHtml = (s: string) =>
  s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!)
const mediaUrl = (m: unknown) => (m && typeof m === 'object' ? ((m as Media).url ?? null) : null)
/** The shop is closed («Доступ до магазину»): feeds stay empty like the sitemap. */
export const feedsClosed = async () => !!(await getStoreAccess().catch(() => null))?.closed

/** The published catalogue as offers (a product with variants gives one offer per variant, grouped) + its categories. */
/**
 * Google Merchant's title rule: brand + what the product is + its key property + volume, up to 150 characters, no
 * promo words («CHOICE Anti-Age Code, комплекс антиоксидантів, 60 капсул»). The subtitle's first clause says what it is.
 */
export function shoppingTitle(p: {
  title: string
  brand?: string | null
  subtitle?: string | null
  volume?: string | null
}): string {
  const parts: string[] = []
  const name =
    p.brand && !p.title.toLowerCase().includes(p.brand.toLowerCase())
      ? `${p.brand} ${p.title}`
      : p.title
  parts.push(name)
  const what = (p.subtitle ?? '').split(/[.,;:(]|\s[—–-]\s/)[0]?.trim()
  if (what && what.length <= 70 && !name.toLowerCase().includes(what.toLowerCase())) {
    parts.push(
      /^\p{Lu}[\p{Lu}\d-]/u.test(what) ? what : what.charAt(0).toLowerCase() + what.slice(1),
    )
  }
  const volume = p.volume?.trim()
  if (volume && !name.includes(volume)) parts.push(volume)
  let out = parts.join(', ')
  while (out.length > 150 && parts.length > 1)
    out = (parts.splice(parts.length - 2, 1), parts.join(', '))
  return out.slice(0, 150)
}

export async function loadFeed(): Promise<{ offers: FeedOffer[]; categories: FeedCategory[] }> {
  const payload = await getPayload({ config: configPromise })
  const [productsRes, categoriesRes, typesRes] = await Promise.all([
    payload.find({
      collection: 'products',
      where: { _status: { equals: 'published' } },
      pagination: false,
      overrideAccess: false,
      depth: 2,
      select: {
        title: true,
        slug: true,
        description: true,
        gallery: true,
        meta: true,
        priceInUAH: true,
        compareAtPriceInUAH: true,
        inventory: true,
        sku: true,
        enableVariants: true,
        variants: true,
        categories: true,
        specs: true,
        landing: true,
      },
    }),
    payload.find({
      collection: 'categories',
      pagination: false,
      overrideAccess: false,
      depth: 0,
      select: { title: true, slug: true, kind: true, parent: true, marketplaces: true },
    }),
    // Option types («Колір», «Об’єм») sit one level deeper than depth 2 reaches
    payload.find({
      collection: 'variantTypes',
      pagination: false,
      overrideAccess: false,
      depth: 0,
      select: { label: true },
    }),
  ])
  const typeLabel = new Map(
    (typesRes.docs as Pick<VariantType, 'id' | 'label'>[]).map((t) => [t.id, t.label]),
  )

  const cats = categoriesRes.docs as Pick<
    Category,
    'id' | 'title' | 'slug' | 'kind' | 'parent' | 'marketplaces'
  >[]
  const byId = new Map(cats.map((c) => [c.id, c]))
  const parentOf = (c: (typeof cats)[number]) =>
    c.parent == null ? null : typeof c.parent === 'object' ? c.parent.id : c.parent
  /** A marketplace category: the category's own, else the nearest parent's. */
  const mapped = <K extends 'google' | 'prom' | 'rozetka'>(id: number | null, key: K) => {
    for (
      let c = id == null ? undefined : byId.get(id), guard = 0;
      c && guard < 8;
      c = byId.get(parentOf(c) ?? -1), guard++
    ) {
      const v = c.marketplaces?.[key]
      if (v != null && String(v).trim() !== '')
        return v as NonNullable<NonNullable<Category['marketplaces']>[K]>
    }
    return null
  }
  // Marketplace trees: sections and categories only (brands and collections are labels, not places in a tree)
  const isTree = (c?: (typeof cats)[number]) =>
    !!c && (c.kind === 'category' || c.kind === 'section' || !c.kind)
  const categories: FeedCategory[] = cats.filter(isTree).map((c) => {
    const p = parentOf(c)
    const rz = mapped(c.id, 'rozetka')
    return {
      id: c.id,
      parentId: p != null && isTree(byId.get(p)) ? p : null,
      title: c.title,
      url: absUrl(categoryPath(c.slug ?? '', c.kind)),
      rozetkaId: rz ? String(rz).trim() : null,
    }
  })
  const chain = (id: number): string[] => {
    const names: string[] = []
    for (let c = byId.get(id), guard = 0; c && guard < 8; c = byId.get(parentOf(c) ?? -1), guard++)
      names.unshift(c.title)
    return names
  }

  const offers: FeedOffer[] = []
  for (const p of productsRes.docs as Product[]) {
    if (!p.slug) continue
    const productCats = (p.categories ?? []).filter(
      (c): c is Category => typeof c === 'object' && !!c,
    )
    const brand = productCats.find((c) => c.kind === 'brand')?.title ?? null
    const main =
      productCats.find((c) => c.kind === 'category') ?? productCats.find((c) => isTree(c)) ?? null
    const paragraphs = lexicalParagraphs(p.description)
    if (!paragraphs.length) {
      const fallback = p.meta?.description || p.landing?.purpose
      if (fallback) paragraphs.push(fallback)
    }
    const text = paragraphs.join('\n\n').slice(0, 4900) || p.title
    const html = (paragraphs.length ? paragraphs : [p.title])
      .map((t) => `<p>${escHtml(t).replace(/\n/g, '<br>')}</p>`)
      .join('')
    const gallery = p.gallery ?? []
    const photos = [
      ...new Set(
        [...gallery.map((g) => mediaUrl(g.image)), mediaUrl(p.meta?.image)].filter(
          (u): u is string => !!u,
        ),
      ),
    ].map((u) => absUrl(u))
    const specs = (p.specs ?? [])
      .filter((s) => s.name && s.value)
      .map((s) => ({ name: s.name, value: [s.value, s.unit].filter(Boolean).join(' ') }))
    const base = {
      text,
      html,
      brand,
      categoryId: main?.id ?? null,
      categoryPath: main ? chain(main.id) : [],
      // A brand or collection may carry one too (a product only in «Start Box»): the main category first
      googleCategory:
        mapped(main?.id ?? null, 'google') ??
        productCats.map((c) => mapped(c.id, 'google')).find((v) => v != null) ??
        null,
      promCategory: (() => {
        const v =
          mapped(main?.id ?? null, 'prom') ??
          productCats.map((c) => mapped(c.id, 'prom')).find((x) => x != null)
        return v ? String(v).trim() : null
      })(),
    }
    const url = absUrl(`/products/${p.slug}`)
    const shopping =
      p.meta?.shoppingTitle?.trim() ||
      shoppingTitle({
        title: p.title,
        brand,
        subtitle: p.landing?.subtitle,
        volume: p.landing?.volume,
      })

    const variants = p.enableVariants
      ? (p.variants?.docs ?? []).filter(
          (v): v is Variant => typeof v === 'object' && !!v && v._status !== 'draft',
        )
      : []
    if (variants.length) {
      for (const v of variants) {
        const opts = (v.options ?? []).filter(
          (o): o is VariantOption => typeof o === 'object' && !!o,
        )
        const params = opts.map((o) => ({
          name:
            typeLabel.get(typeof o.variantType === 'object' ? o.variantType.id : o.variantType) ||
            'Варіант',
          value: o.label,
        }))
        // The variant's own photos first (gallery rows tied to one of its options), then the rest
        const optIds = new Set(opts.map((o) => o.id))
        const own = gallery
          .filter(
            (g) =>
              g.variantOption != null &&
              optIds.has(
                typeof g.variantOption === 'object' ? g.variantOption.id : g.variantOption,
              ),
          )
          .map((g) => mediaUrl(g.image))
          .filter((u): u is string => !!u)
          .map((u) => absUrl(u))
        const price = v.priceInUAH ?? p.priceInUAH
        if (typeof price !== 'number' || price <= 0) continue
        const old = v.compareAtPriceInUAH ?? null
        offers.push({
          ...base,
          id: `${p.id}-${v.id}`,
          groupId: String(p.id),
          title: `${p.title} — ${opts.map((o) => o.label).join(', ') || v.title || ''}`.replace(
            / — $/,
            '',
          ),
          shoppingTitle: [shopping, ...opts.map((o) => o.label)].join(', ').slice(0, 150),
          url: `${url}?variant=${v.id}`,
          images: [...new Set([...own, ...photos])].slice(0, 10),
          price: price / 100,
          oldPrice: old && old > price ? old / 100 : null,
          quantity: Math.max(0, v.inventory ?? 0),
          sku: v.sku || null,
          params: [...params, ...specs],
        })
      }
      continue
    }
    if (typeof p.priceInUAH !== 'number' || p.priceInUAH <= 0) continue
    const old = p.compareAtPriceInUAH ?? null
    offers.push({
      ...base,
      id: String(p.id),
      groupId: null,
      title: p.title,
      shoppingTitle: shopping,
      url,
      images: photos.slice(0, 10),
      price: p.priceInUAH / 100,
      oldPrice: old && old > p.priceInUAH ? old / 100 : null,
      quantity: Math.max(0, p.inventory ?? 0),
      sku: p.sku || null,
      params: specs,
    })
  }
  return { offers, categories }
}

const x = (s: unknown) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]!,
  )
const cdata = (s: string) => `<![CDATA[${s.replace(/]]>/g, ']]]]><![CDATA[>')}]]>`
const money = (n: number) => n.toFixed(2)
const isColor = (name: string) => /кол[іi]р|колор|цвет|colou?r/i.test(name)
const isSize = (name: string) => /розм[іi]р|размер|size/i.test(name)

/** Google Merchant Center feed (RSS 2.0 + g:). Meta Commerce Manager accepts the same file. */
export function googleFeed(offers: FeedOffer[]): string {
  const shop = siteName()
  const items = offers.map((o) => {
    const color = o.params.find((p) => isColor(p.name))?.value
    const size = o.params.find((p) => isSize(p.name))?.value
    const tags = [
      `<g:id>${x(o.id)}</g:id>`,
      `<g:title>${x(o.shoppingTitle.slice(0, 150))}</g:title>`,
      `<g:description>${x(o.text)}</g:description>`,
      `<g:link>${x(o.url)}</g:link>`,
      ...(o.images[0] ? [`<g:image_link>${x(o.images[0])}</g:image_link>`] : []),
      ...o.images.slice(1).map((u) => `<g:additional_image_link>${x(u)}</g:additional_image_link>`),
      `<g:availability>${o.quantity > 0 ? 'in_stock' : 'out_of_stock'}</g:availability>`,
      // With an old price: price = the old one, sale_price = what the buyer pays (Google shows it crossed out)
      `<g:price>${money(o.oldPrice ?? o.price)} UAH</g:price>`,
      ...(o.oldPrice ? [`<g:sale_price>${money(o.price)} UAH</g:sale_price>`] : []),
      `<g:brand>${x(o.brand ?? shop)}</g:brand>`,
      ...(o.sku ? [`<g:mpn>${x(o.sku)}</g:mpn>`] : []),
      '<g:identifier_exists>no</g:identifier_exists>',
      '<g:condition>new</g:condition>',
      ...(o.googleCategory
        ? [`<g:google_product_category>${o.googleCategory}</g:google_product_category>`]
        : []),
      ...(o.categoryPath.length
        ? [`<g:product_type>${x(o.categoryPath.join(' > '))}</g:product_type>`]
        : []),
      ...(o.groupId ? [`<g:item_group_id>${x(o.groupId)}</g:item_group_id>`] : []),
      ...(color ? [`<g:color>${x(color)}</g:color>`] : []),
      ...(size ? [`<g:size>${x(size)}</g:size>`] : []),
    ]
    return `<item>\n  ${tags.join('\n  ')}\n</item>`
  })
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">',
    '<channel>',
    `<title>${x(shop)}</title>`,
    `<link>${x(absUrl('/'))}</link>`,
    `<description>${x(`Товари магазину ${shop}`)}</description>`,
    ...items,
    '</channel>',
    '</rss>',
    '',
  ].join('\n')
}

/** YML (yml_catalog) for Rozetka and Prom: the same offers; they differ in the old-price and stock tag names. */
export function ymlFeed(
  offers: FeedOffer[],
  categories: FeedCategory[],
  market: 'rozetka' | 'prom',
): string {
  const shop = siteName()
  // Only the categories offers use, plus their parents (marketplaces reject offers pointing at unknown ids)
  const used = new Set<number>()
  const byId = new Map(categories.map((c) => [c.id, c]))
  for (const o of offers)
    for (
      let id = o.categoryId, g = 0;
      id != null && g < 8;
      id = byId.get(id)?.parentId ?? null, g++
    )
      used.add(id)
  const cats = categories.filter((c) => used.has(c.id))
  const date = new Date().toISOString().slice(0, 16).replace('T', ' ')
  const offerXml = offers
    .filter((o) => o.categoryId != null && used.has(o.categoryId))
    .map((o) => {
      const attrs = `id="${x(o.id)}" available="${o.quantity > 0 ? 'true' : 'false'}"${o.groupId ? ` group_id="${x(o.groupId)}"` : ''}`
      const tags = [
        `<url>${x(o.url)}</url>`,
        `<price>${money(o.price)}</price>`,
        ...(o.oldPrice
          ? [
              market === 'rozetka'
                ? `<price_old>${money(o.oldPrice)}</price_old>`
                : `<oldprice>${money(o.oldPrice)}</oldprice>`,
            ]
          : []),
        '<currencyId>UAH</currencyId>',
        `<categoryId>${o.categoryId}</categoryId>`,
        ...(market === 'prom' && o.promCategory
          ? [`<portal_category_id>${x(o.promCategory)}</portal_category_id>`]
          : []),
        ...o.images.map((u) => `<picture>${x(u)}</picture>`),
        `<vendor>${x(o.brand ?? shop)}</vendor>`,
        ...(o.sku ? [`<vendorCode>${x(o.sku)}</vendorCode>`] : []),
        market === 'rozetka'
          ? `<stock_quantity>${o.quantity}</stock_quantity>`
          : `<quantity_in_stock>${o.quantity}</quantity_in_stock>`,
        `<name>${x(o.title)}</name>`,
        `<name_ua>${x(o.title)}</name_ua>`,
        `<description>${cdata(o.html)}</description>`,
        `<description_ua>${cdata(o.html)}</description_ua>`,
        ...o.params.map((p) => `<param name="${x(p.name)}">${x(p.value)}</param>`),
      ]
      return `<offer ${attrs}>\n  ${tags.join('\n  ')}\n</offer>`
    })
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<yml_catalog date="${date}">`,
    '<shop>',
    `<name>${x(shop)}</name>`,
    `<company>${x(shop)}</company>`,
    `<url>${x(absUrl('/'))}</url>`,
    '<currencies><currency id="UAH" rate="1"/></currencies>',
    '<categories>',
    ...cats.map(
      (c) =>
        `<category id="${c.id}"${c.parentId != null && used.has(c.parentId) ? ` parentId="${c.parentId}"` : ''}${market === 'rozetka' && c.rozetkaId ? ` rz_id="${x(c.rozetkaId)}"` : ''}>${x(c.title)}</category>`,
    ),
    '</categories>',
    '<offers>',
    ...offerXml,
    '</offers>',
    '</shop>',
    '</yml_catalog>',
    '',
  ].join('\n')
}

/** Hotline.ua price list (its own XML: <price> → <categories>, <items>). Only goods in stock (Hotline lists offers to
 * buy now); each variant is its own item with the option in the name. firmId is the shop's number in the Hotline
 * account — set HOTLINE_FIRM_ID on the server once the shop is registered there (the tag is left out until then). */
export function hotlineFeed(offers: FeedOffer[], categories: FeedCategory[]): string {
  const shop = siteName()
  const used = new Set<number>()
  const byId = new Map(categories.map((c) => [c.id, c]))
  const items = offers.filter((o) => o.quantity > 0 && o.categoryId != null)
  for (const o of items)
    for (
      let id = o.categoryId, g = 0;
      id != null && g < 8;
      id = byId.get(id)?.parentId ?? null, g++
    )
      used.add(id)
  const cats = categories.filter((c) => used.has(c.id))
  const firmId = (process.env.HOTLINE_FIRM_ID ?? '').trim()
  const date = new Date().toLocaleString('sv-SE', { timeZone: KYIV_TZ }).slice(0, 16)
  const itemXml = items.map((o) => {
    const tags = [
      `<id>${x(o.id)}</id>`,
      `<categoryId>${o.categoryId}</categoryId>`,
      ...(o.sku ? [`<code>${x(o.sku)}</code>`] : []),
      `<vendor>${x(o.brand ?? shop)}</vendor>`,
      `<name>${x(o.title)}</name>`,
      `<description>${x(o.text.slice(0, 2000))}</description>`,
      `<url>${x(o.url)}</url>`,
      ...o.images.map((u) => `<image>${x(u)}</image>`),
      `<priceRUAH>${money(o.price)}</priceRUAH>`,
      ...(o.oldPrice ? [`<oldprice>${money(o.oldPrice)}</oldprice>`] : []),
      '<stock>В наявності</stock>',
      '<condition>0</condition>',
      ...o.params.map((p) => `<param name="${x(p.name)}">${x(p.value)}</param>`),
    ]
    return `<item>\n  ${tags.join('\n  ')}\n</item>`
  })
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<price>',
    `<date>${date}</date>`,
    `<firmName>${x(shop)}</firmName>`,
    ...(firmId ? [`<firmId>${x(firmId)}</firmId>`] : []),
    '<categories>',
    ...cats.map(
      (c) =>
        `<category><id>${c.id}</id>${c.parentId != null && used.has(c.parentId) ? `<parentId>${c.parentId}</parentId>` : ''}<name>${x(c.title)}</name></category>`,
    ),
    '</categories>',
    '<items>',
    ...itemXml,
    '</items>',
    '</price>',
    '',
  ].join('\n')
}
