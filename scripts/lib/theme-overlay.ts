// Theme overlays → the Promo global («Попапи, cookie, пошук»), called by scripts/import-loyalty-theme.ts:
// - promo popup: sections/overlay-group.json → bh-promo-popup (text / newsletter / products blocks, triggers);
// - spin wheel: overlay-group.json → bh-spin-wheel settings (miss text from the section's schema default) and
//   the segments from the export's `spinPrizes` (Shopify metaobjects bh_spin_prize), else the theme's
//   seed values (bioharmony/seed/spin-prizes.mjs) below;
// - cookie banner: overlay-group.json → cookie-banner heading and text;
// - search panel: header-group.json → search_link (quick links), search_products (category, limit, heading),
//   search_collections (heading + categories).
// Uses the Payload Local API and the helpers in ./theme and ./shopify-links.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Payload } from 'payload'

import type { Promo } from '../../src/payload-types'
import { shopifyPath } from './shopify-links'
import { blocksOf, htmlToText, readThemeJson, sectionsOf, str, type ThemeTemplate } from './theme'

type SpinPrize = {
  label: string
  code: string
  weight: number
  position?: number
  empty?: boolean
  color?: string
  text_color?: string
}

const GREEN = '#f6f2e9'
const GREY = '#8b8a7c'
// The wheel as the theme's seed creates it (used when the export has no spinPrizes).
const FALLBACK_PRIZES: SpinPrize[] = [
  { label: '−5%', code: 'SPIN5', weight: 25, color: '#6a9a5f', text_color: '#ffffff' },
  { label: 'Майже!', code: 'MISS1', weight: 8, empty: true, color: GREEN, text_color: GREY },
  { label: '−10%', code: 'SPIN10', weight: 15, color: '#2f5a2a', text_color: '#ffffff' },
  { label: 'Ой, мимо', code: 'MISS2', weight: 8, empty: true, color: GREEN, text_color: GREY },
  { label: 'Доставка 0 ₴', code: 'SPINSHIP', weight: 12, color: '#e0a526', text_color: '#1f3320' },
  { label: 'Не зараз', code: 'MISS3', weight: 8, empty: true, color: GREEN, text_color: GREY },
  { label: '−15%', code: 'SPIN15', weight: 5, color: '#bc4749', text_color: '#ffffff' },
  { label: 'Удача поруч', code: 'MISS4', weight: 8, empty: true, color: GREEN, text_color: GREY },
  { label: '−100 ₴', code: 'SPINGIFT', weight: 3, color: '#1f3320', text_color: '#ffffff' },
  { label: 'Без призу', code: 'MISS5', weight: 8, empty: true, color: GREEN, text_color: GREY },
]

/** A liquid section's schema default for a setting id (the theme keeps some texts only there). */
function schemaDefault(themeDir: string, section: string, id: string): string {
  try {
    const liquid = readFileSync(join(themeDir, 'sections', `${section}.liquid`), 'utf8')
    const schema = JSON.parse(liquid.split('{% schema %}')[1].split('{% endschema %}')[0]) as {
      settings?: { id?: string; default?: unknown }[]
    }
    return str(schema.settings?.find((s) => s.id === id)?.default)
  } catch {
    return ''
  }
}

/** Theme rich text → plain paragraphs, keeping **bold**. */
const plain = (html: unknown) => htmlToText(html) || null

const triggers = (s: Record<string, unknown>) => ({
  delay: Number(s.delay ?? 0),
  scroll: Number(s.scroll ?? 0),
  days: Number(s.days ?? 7),
  exitIntent: s.exit_intent !== false,
})

export async function importThemeOverlays(
  payload: Payload,
  opts: {
    themeDir: string
    headerGroup: ThemeTemplate
    spinPrizes?: SpinPrize[]
    context?: Record<string, unknown>
  },
) {
  const { themeDir, headerGroup } = opts
  const overlay = readThemeJson<ThemeTemplate>(themeDir, 'sections/overlay-group.json')
  const sections = sectionsOf(overlay)
  const promoSection = sections.find((s) => s.type === 'bh-promo-popup')
  const wheelSection = sections.find((s) => s.type === 'bh-spin-wheel')
  const cookieSection = sections.find((s) => s.type === 'cookie-banner')

  const { docs: categories } = await payload.find({
    collection: 'categories',
    pagination: false,
    depth: 0,
    select: { slug: true },
  })
  const categoryHandles = new Set(categories.map((c) => c.slug))
  const categoryId = (handle: unknown) => categories.find((c) => c.slug === str(handle))?.id ?? null

  // ── Promo popup ──
  const promoBlocks = promoSection ? blocksOf(promoSection) : []
  const textBlock = promoBlocks.find((b) => b.type === 'text')?.settings ?? {}
  const newsletter = promoBlocks.find((b) => b.type === 'newsletter')?.settings ?? {}
  const productsBlock = promoBlocks.find((b) => b.type === 'products')?.settings ?? {}
  const productSlugs = Array.isArray(productsBlock.products)
    ? (productsBlock.products as string[])
    : []
  const { docs: popupProducts } = productSlugs.length
    ? await payload.find({
        collection: 'products',
        where: { slug: { in: productSlugs } },
        pagination: false,
        depth: 0,
        select: { slug: true },
      })
    : { docs: [] }

  // ── Wheel segments ──
  const prizes = (opts.spinPrizes?.length ? opts.spinPrizes : FALLBACK_PRIZES)
    .map((p, i) => ({ ...p, position: p.position ?? i + 1 }))
    .sort((a, b) => a.position - b.position)

  // ── Search panel (header blocks) ──
  const headerSection = sectionsOf(headerGroup).find((s) => s.type === 'header')
  const headerBlocks = headerSection ? blocksOf(headerSection) : []
  const searchProducts = headerBlocks.find((b) => b.type === 'search_products')?.settings ?? {}
  const searchCollections =
    headerBlocks.find((b) => b.type === 'search_collections')?.settings ?? {}
  const collectionHandles = Array.isArray(searchCollections.collections)
    ? (searchCollections.collections as string[])
    : []

  const ps = promoSection?.settings ?? {}
  const ws = wheelSection?.settings ?? {}
  const data: Partial<Promo> = {
    popup: {
      enabled: !!promoSection,
      eyebrow: str(textBlock.eyebrow) || null,
      heading: str(textBlock.heading) || null,
      text: plain(textBlock.text),
      placeholder: str(newsletter.placeholder) || null,
      buttonLabel: str(newsletter.button_label) || null,
      discountCode: str(newsletter.discount_code).trim().toUpperCase() || null,
      note: str(newsletter.note) || null,
      successText: plain(newsletter.success_text),
      alreadyText: plain(newsletter.already_text),
      productsHeading: str(productsBlock.heading) || null,
      // Keep the theme's order.
      products: productSlugs
        .map((slug) => popupProducts.find((p) => p.slug === slug)?.id)
        .filter((id): id is number => typeof id === 'number'),
      triggers: triggers(ps),
    },
    wheel: {
      enabled: !!wheelSection,
      eyebrow: str(ws.eyebrow) || null,
      heading: str(ws.heading) || null,
      text: plain(ws.text),
      buttonLabel: str(ws.button_label) || null,
      note: str(ws.note) || null,
      missText: str(ws.miss_text) || schemaDefault(themeDir, 'bh-spin-wheel', 'miss_text') || null,
      triggers: triggers(ws),
      segments: prizes.map((p) => ({
        label: p.label,
        code: p.code.toUpperCase(),
        weight: Number(p.weight) || 0,
        empty: !!p.empty,
        color: p.color || (p.empty ? GREEN : '#6a9a5f'),
        textColor: p.text_color || (p.empty ? GREY : '#ffffff'),
      })),
    },
    cookies: {
      enabled: !!cookieSection,
      heading: htmlToText(cookieSection?.settings?.heading).replace(/\*\*/g, '') || null,
      text: plain(cookieSection?.settings?.text),
    },
    search: {
      quickLinks: headerBlocks
        .filter((b) => b.type === 'search_link')
        .map((b) => ({
          label: str(b.settings?.title),
          url: shopifyPath(str(b.settings?.link), categoryHandles) || '/',
        }))
        .filter((l) => l.label),
      productsHeading: str(searchProducts.heading) || null,
      productsLimit: Number(searchProducts.limit) || 6,
      productsCategory: categoryId(searchProducts.collection),
      categoriesHeading: str(searchCollections.heading) || null,
      categories: collectionHandles
        .map(categoryId)
        .filter((id): id is number => typeof id === 'number'),
    },
  }

  await payload.updateGlobal({ slug: 'promo', data, context: opts.context })
  // Since 2026-12-14 the storefront reads these two from globals of their own
  await payload.updateGlobal({
    slug: 'search-panel',
    data: data.search as never,
    context: opts.context,
  })
  await payload.updateGlobal({
    slug: 'cookie-banner',
    data: data.cookies as never,
    context: opts.context,
  })
  payload.logger.info(
    `promo: popup ${data.popup?.enabled ? 'on' : 'off'} (${data.popup?.products?.length} products), ` +
      `wheel ${data.wheel?.segments?.length} segments (${opts.spinPrizes?.length ? 'export' : 'fallback'}), ` +
      `cookie banner ${data.cookies?.enabled ? 'on' : 'off'}, search: ${data.search?.quickLinks?.length} quick links, ` +
      `${data.search?.categories?.length} categories`,
  )
}
