// Product feeds for marketplaces and ads: one loader of the published catalogue (products and their variants as
// flat offers: price, old price, stock, photos, brand, category, plain-text and HTML description, options as params)
// and two writers on top of it — Google Merchant RSS 2.0 with the g: namespace (Meta's Facebook/Instagram catalogue
// reads the same file) and YML (yml_catalog) for Rozetka and Prom. Marketplace categories come from the category's
// «Категорії маркетплейсів» (or the nearest parent's): g:google_product_category, Prom portal_category_id, Rozetka rz_id. Served by src/app/(app)/feeds/*/route.ts, cached
// an hour. Prices are stored in kopecks; URLs are absolute (NEXT_PUBLIC_SERVER_URL). Uses the Payload Local API with
// public access (drafts stay out). The writers are in lib/feeds/writers (re-exported here). Server only.
import configPromise from '@payload-config'
import { getPayload } from 'payload'

import type { Category, Media, Product, Variant, VariantOption, VariantType } from '@/payload-types'
import { categoryPath } from '@/lib/categoryPath'
import { absUrl } from '@/lib/seo'
import { getStoreAccess } from '@/lib/storeAccess.server'
import { shoppingTitle } from '@/lib/shoppingTitle'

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
  /** The barcode (lib/gtin) */
  gtin: string | null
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
          gtin: v.gtin || null,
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
      gtin: p.meta?.gtin || null,
      params: specs,
    })
  }
  return { offers, categories }
}

export { googleFeed, hotlineFeed, ymlFeed } from '@/lib/feeds/writers'
