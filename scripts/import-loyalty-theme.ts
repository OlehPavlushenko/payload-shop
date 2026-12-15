// Import a Shopify store's Loyalty theme setup into Payload: the Header/Footer globals and the home page:
// - Header: logo (settings_data → logo), announcement bar, main menu with dropdowns, running line,
//   popular search terms (sections/header-group.json);
// - Footer: newsletter band, shop description, link columns, contacts and social links
//   (sections/footer-group.json + settings_data store_* / social_*; the shop email comes from the export);
// - Home page: templates/index.json sections → the `home` page's layout blocks (hero slider, trust bar,
//   category tiles, product lists, brands, image + features, popular categories, blog posts, FAQ).
// Menus come from the export (needs read_online_store_navigation) or scripts/data/<store>-menus.json.
// Theme images (shopify://shop_images/…) are downloaded from the store's CDN into Media once.
// Run after the catalog import (pnpm shopify:import), so category links resolve:
//
//   pnpm theme:import [--theme ../bioharmony/loyalty-theme] [--export data/shopify-export.json]
//
// Uses the Payload Local API; helpers in scripts/lib (theme, media, shopify-links).
import config from '@payload-config'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { getPayload } from 'payload'

import type { Footer, Header, Page } from '../src/payload-types'
import { acquireImportLock } from './lib/importLock'
import { mediaFromUrl } from './lib/media'
import { shopifyPath } from './lib/shopify-links'
import { importThemeOverlays } from './lib/theme-overlay'
import { importThemePages } from './lib/theme-pages'
import { applyCategoryTree } from './lib/category-tree'
import {
  blocksOf,
  cdnFilesBase,
  htmlToText,
  readThemeJson,
  sectionsOf,
  shopImageUrl,
  str,
  type ThemeTemplate,
} from './lib/theme'
import { applyBrandLogos } from './lib/brand-logos'

type MenuItem = { title: string; url: string; items?: MenuItem[] }
type Menu = { handle: string; title: string; items: MenuItem[] }
type Export = {
  shop: { name: string; contactEmail?: string; primaryDomain?: { url: string } }
  products: { media: { image: { url: string } }[] }[]
  menus?: Menu[]
  collections?: {
    handle: string
    title: string
    image?: { url: string; altText?: string | null } | null
  }[]
}

const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(name)
  return resolve(i > -1 ? process.argv[i + 1] : fallback)
}
const themeDir = arg('--theme', '../bioharmony/loyalty-theme')
const exportFile = arg('--export', 'data/shopify-export.json')

const data: Export = JSON.parse(readFileSync(exportFile, 'utf8'))
const settings = readThemeJson<{ current: Record<string, unknown> }>(
  themeDir,
  'config/settings_data.json',
).current
const headerGroup = readThemeJson<ThemeTemplate>(themeDir, 'sections/header-group.json')
const footerGroup = readThemeJson<ThemeTemplate>(themeDir, 'sections/footer-group.json')

acquireImportLock('theme:import')
const payload = await getPayload({ config })
const log = (msg: string) => payload.logger.info(msg)
const noRevalidate = { disableRevalidate: true }

const cdn = cdnFilesBase(data.products.flatMap((p) => p.media.map((m) => m.image.url)))
if (!cdn) throw new Error('Could not find the store CDN folder in the export')
const image = async (ref: unknown, alt: string) => {
  const url = shopImageUrl(ref, cdn)
  return url ? mediaFromUrl(payload, url, alt) : null
}

// Menus: from the export, else the fallback file named after the store (bioharmony-demo.myshopify.com → bioharmony-demo).
const storeKey = (data.shop.primaryDomain?.url ?? '').replace(/^https?:\/\//, '').split('.')[0]
const fallbackFile = resolve('scripts/data', `${storeKey}-menus.json`)
const menus: Menu[] = data.menus?.length
  ? data.menus
  : existsSync(fallbackFile)
    ? JSON.parse(readFileSync(fallbackFile, 'utf8')).menus
    : []
const menu = (handle: unknown) => menus.find((m) => m.handle === str(handle))
log(
  `menus: ${menus.length} (${data.menus?.length ? 'export' : existsSync(fallbackFile) ? fallbackFile : 'none'})`,
)

const { docs: categories } = await payload.find({
  collection: 'categories',
  pagination: false,
  select: { slug: true },
})
const categoryHandles = new Set(categories.map((c) => c.slug))
const path = (url: unknown) => (str(url) ? shopifyPath(str(url), categoryHandles) : '')
const customLink = (label: string, url: unknown) => ({
  type: 'custom' as const,
  label,
  url: path(url) || '/',
})

// ── Header ─────────────────────────────────────────────────────────────────────────────────────────
const sectionOf = (group: ThemeTemplate, type: string) =>
  sectionsOf(group).find((s) => s.type === type)

const announcementSection = sectionOf(headerGroup, 'announcement-bar')
const headerSection = sectionOf(headerGroup, 'header')
const marqueeSection = sectionOf(headerGroup, 'marquee')
const mainMenu = menu(headerSection?.settings?.menu ?? 'main-menu')

const header: Partial<Header> = {
  logo: await image(settings.logo, data.shop.name),
  // The store's favicon (theme settings «favicon») → «Іконка сайту»
  favicon: await image(settings.favicon, `${data.shop.name} — іконка`),
  announcements: announcementSection
    ? blocksOf(announcementSection).map((b) => ({
        text: htmlToText(b.settings?.text),
        url: path(b.settings?.link) || null,
      }))
    : [],
  navItems: (mainMenu?.items ?? []).map((item) => ({
    link: customLink(item.title, item.url),
    children: (item.items ?? [])
      // Shopify menus often repeat the parent as the first child; the dropdown doesn't need it.
      .filter((c) => c.url !== item.url)
      .map((c) => ({ link: customLink(c.title, c.url) })),
  })),
  marquee: marqueeSection
    ? blocksOf(marqueeSection).map((b) => ({ text: htmlToText(b.settings?.text) }))
    : [],
}
// Popular search terms live in «Пошук на сайті» (search-panel.terms) since the admin pass 2026-12-14
const terms = headerSection
  ? blocksOf(headerSection)
      .filter((b) => b.type === 'search_term')
      .map((b) => ({ term: str(b.settings?.term) }))
  : []
await payload.updateGlobal({ slug: 'header', data: header, context: noRevalidate })
await payload.updateGlobal({ slug: 'search-panel', data: { terms }, context: noRevalidate })
log(
  `header: logo ${header.logo ? 'yes' : 'no'}, ${header.announcements?.length} announcements, ` +
    `${header.navItems?.length} menu items, ${header.marquee?.length} marquee phrases, ${terms.length} search terms`,
)

// ── Footer ─────────────────────────────────────────────────────────────────────────────────────────
const newsletterSection = sectionOf(footerGroup, 'newsletter')
const footerSection = sectionOf(footerGroup, 'footer')
const footerBlocks = footerSection ? blocksOf(footerSection) : []
const socialPlatforms = ['instagram', 'facebook', 'tiktok', 'youtube', 'telegram', 'viber'] as const

const footer: Partial<Footer> = {
  newsletter: {
    heading: str(newsletterSection?.settings?.heading) || null,
    text: htmlToText(newsletterSection?.settings?.text).replace(/\*\*/g, '') || null,
  },
  about:
    htmlToText(footerBlocks.find((b) => b.type === 'brand')?.settings?.text).replace(/\*\*/g, '') ||
    null,
  columns: footerBlocks
    .filter((b) => b.type === 'menu')
    .map((b) => {
      const m = menu(b.settings?.menu)
      return {
        heading: str(b.settings?.heading) || m?.title || '',
        links: (m?.items ?? []).map((item) => ({ link: customLink(item.title, item.url) })),
      }
    })
    .filter((c) => c.heading && c.links.length),
  contacts: {
    address: str(settings.store_address) || null,
    phone: str(settings.store_phone) || null,
    email: data.shop.contactEmail || null,
    hours: str(settings.store_hours) || null,
  },
  socials: socialPlatforms
    .map((platform) => ({ platform, url: str(settings[`social_${platform}`]) }))
    .filter((s) => /^https?:\/\//.test(s.url)),
}
await payload.updateGlobal({ slug: 'footer', data: footer, context: noRevalidate })
log(`footer: ${footer.columns?.length} link columns, ${footer.socials?.length} social links`)

// ── Home page ──────────────────────────────────────────────────────────────────────────────────────
// templates/index.json → the `home` page (no hero, layout blocks in the theme's order):
// hero → heroSlider, trust-bar → trustBar, need-tiles → categoryTiles, product-list → productList,
// brands → brands, image-text → imageFeatures, collection-list → categoryList, blog-posts → postsList,
// faq → faq. Other section types are skipped (logged). Collection handles become category ids.
const homeTemplate = readThemeJson<ThemeTemplate>(themeDir, 'templates/index.json')
const categoryId = (handle: unknown) => categories.find((c) => c.slug === str(handle))?.id ?? null
const plain = (html: unknown) => htmlToText(html).replace(/\*\*/g, '') || null
const collectionImage = async (handle: string) => {
  const c = data.collections?.find((x) => x.handle === handle)
  return c?.image?.url
    ? mediaFromUrl(payload, c.image.url, c.image.altText || c.title, { prefix: 'collection' })
    : null
}

type Layout = NonNullable<Page['layout']>
const layout: Layout = []
const skipped: string[] = []
for (const section of sectionsOf(homeTemplate)) {
  const s = section.settings ?? {}
  const blocks = blocksOf(section)
  switch (section.type) {
    case 'hero': {
      const slides = []
      for (const b of blocks.filter((b) => b.type === 'slide')) {
        const st = b.settings ?? {}
        const heading = str(st.heading)
        const img = await image(st.image, heading)
        if (!img) continue
        slides.push({
          image: img,
          mobileImage: await image(st.image_mobile, heading),
          eyebrow: str(st.eyebrow) || null,
          heading,
          text: plain(st.text),
          buttonLabel: str(st.button_label) || null,
          buttonUrl: path(st.button_link) || null,
        })
      }
      if (slides.length)
        layout.push({ blockType: 'heroSlider', slides, autoplay: Number(s.autoplay ?? 6) })
      break
    }
    case 'trust-bar':
      layout.push({
        blockType: 'trustBar',
        items: blocks.map((b) => ({
          icon: str(b.settings?.icon) as never,
          title: str(b.settings?.title),
          text: str(b.settings?.text) || null,
        })),
      })
      break
    case 'need-tiles':
      layout.push({
        blockType: 'categoryTiles',
        heading: str(s.heading) || null,
        linkLabel: str(s.link_label) || null,
        linkUrl: '/shop',
        tiles: blocks.flatMap((b) => {
          const category = categoryId(b.settings?.collection)
          if (!category) return []
          return [
            {
              title: str(b.settings?.title),
              text: str(b.settings?.text) || null,
              category,
              icon: str(b.settings?.icon) as never,
              tint: str(b.settings?.tint) || null,
            },
          ]
        }),
      })
      break
    case 'product-list': {
      const category = categoryId(s.collection)
      if (!category) {
        skipped.push(`product-list «${str(s.heading)}» (no category ${str(s.collection)})`)
        break
      }
      const kind = str(s.layout)
      const listLayout = kind === 'slider' || kind === 'banner' ? kind : 'grid'
      layout.push({
        blockType: 'productList',
        heading: str(s.heading) || null,
        linkLabel: str(s.link_label) || null,
        category,
        layout: listLayout,
        limit: Number(s.limit) || 8,
        text: plain(s.text),
        image: listLayout === 'banner' ? await image(s.image, str(s.heading)) : null,
      })
      break
    }
    case 'brands': {
      const items = []
      for (const b of blocks) {
        const name = str(b.settings?.name)
        items.push({
          logo: await image(b.settings?.image, name),
          name,
          url: path(b.settings?.link) || null,
        })
      }
      layout.push({
        blockType: 'brands',
        heading: str(s.heading) || null,
        linkLabel: str(s.link_label) || null,
        linkUrl: path(s.link) || null,
        items,
      })
      break
    }
    case 'image-text':
      layout.push({
        blockType: 'imageFeatures',
        eyebrow: str(s.eyebrow) || null,
        heading: str(s.heading) || null,
        text: plain(s.text),
        image: await image(s.image, str(s.heading)),
        imagePosition: str(s.image_position) === 'left' ? 'left' : 'right',
        features: blocks
          .filter((b) => b.type === 'feature')
          .map((b) => ({
            icon: str(b.settings?.icon) as never,
            title: str(b.settings?.title),
            text: str(b.settings?.text) || null,
          })),
        buttonLabel: str(s.button_label) || null,
        buttonUrl: path(s.button_link) || null,
      })
      break
    case 'collection-list': {
      const handles = Array.isArray(s.collections) ? (s.collections as string[]) : []
      const items = []
      for (const handle of handles) {
        const category = categoryId(handle)
        if (category) items.push({ category, image: await collectionImage(handle) })
      }
      layout.push({
        blockType: 'categoryList',
        heading: str(s.heading) || null,
        linkLabel: str(s.link_label) || null,
        linkUrl: '/shop',
        items,
      })
      break
    }
    case 'blog-posts':
      layout.push({
        blockType: 'postsList',
        heading: str(s.heading) || null,
        linkLabel: str(s.link_label) || null,
        limit: Number(s.limit) || 4,
      })
      break
    case 'faq':
      layout.push({
        blockType: 'faq',
        eyebrow: str(s.eyebrow) || null,
        heading: str(s.heading) || null,
        text: plain(s.text),
        buttonLabel: str(s.button_label) || null,
        buttonUrl: path(s.button_link) || null,
        questions: blocks.map((b) => ({
          question: str(b.settings?.question),
          answer: plain(b.settings?.answer) ?? '',
        })),
      })
      break
    default:
      skipped.push(section.type)
  }
}

// The template's demo `home` page goes; the theme's home page takes its place.
await payload.delete({
  collection: 'pages',
  where: { slug: { equals: 'home' } },
  context: noRevalidate,
})
await payload.create({
  collection: 'pages',
  context: noRevalidate,
  data: {
    title: 'Головна',
    slug: 'home',
    _status: 'published',
    hero: { type: 'none' },
    layout,
    meta: { title: data.shop.name, description: str(settings.store_description) || null },
  },
})
log(
  `home page: ${layout.map((b) => b.blockType).join(', ')}` +
    (skipped.length ? `; skipped: ${skipped.join(', ')}` : ''),
)

// ── Overlays + search panel (Promo global) ──────────────────────────────────────────────────────────
await importThemeOverlays(payload, {
  themeDir,
  headerGroup,
  spinPrizes: (data as { spinPrizes?: Parameters<typeof importThemeOverlays>[1]['spinPrizes'] })
    .spinPrizes,
  context: noRevalidate,
})

// ── Category kinds and parents from the main menu (breadcrumbs, brands) ──
const treeCounts = await applyCategoryTree(payload, menu('main-menu')?.items, noRevalidate)
log(`categories: ${JSON.stringify(treeCounts)}`)

// ── Info pages, brand category layouts, /brands and /categories (scripts/lib/theme-pages) ──────────
await importThemePages({
  payload,
  themeDir,
  cdn,
  storeKey,
  pages: (data as { pages?: { handle: string; title: string }[] }).pages ?? [],
  context: noRevalidate,
})

// Brand logos from the «Бренди» blocks into the brand categories (filters' brand tiles)
log(`brand logos: ${await applyBrandLogos(payload, noRevalidate)}`)

// Ask the running storefront to drop its caches (this script runs outside Next).
const serverUrl = process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000'
try {
  const res = await fetch(`${serverUrl}/next/revalidate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-revalidate-secret': process.env.PAYLOAD_SECRET ?? '',
    },
    body: JSON.stringify({
      tags: ['global_header', 'global_footer', 'global_promo'],
      paths: ['/'],
    }),
  })
  log(res.ok ? 'storefront caches cleared' : `storefront revalidate: HTTP ${res.status}`)
} catch {
  payload.logger.warn(`storefront at ${serverUrl} not reachable; its caches refresh on restart`)
}

log('done')
process.exit(0)
