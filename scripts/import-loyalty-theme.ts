// Import a Shopify store's Loyalty theme setup into Payload's globals (and, below, the home page):
// - Header: logo (settings_data → logo), announcement bar, main menu with dropdowns, running line,
//   popular search terms (sections/header-group.json);
// - Footer: newsletter band, shop description, link columns, contacts and social links
//   (sections/footer-group.json + settings_data store_* / social_*; the shop email comes from the export).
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

import type { Footer, Header } from '../src/payload-types'
import { mediaFromUrl } from './lib/media'
import { shopifyPath } from './lib/shopify-links'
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

type MenuItem = { title: string; url: string; items?: MenuItem[] }
type Menu = { handle: string; title: string; items: MenuItem[] }
type Export = {
  shop: { name: string; contactEmail?: string; primaryDomain?: { url: string } }
  products: { media: { image: { url: string } }[] }[]
  menus?: Menu[]
}

const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(name)
  return resolve(i > -1 ? process.argv[i + 1] : fallback)
}
const themeDir = arg('--theme', '../bioharmony/loyalty-theme')
const exportFile = arg('--export', 'data/shopify-export.json')

const data: Export = JSON.parse(readFileSync(exportFile, 'utf8'))
const settings = readThemeJson<{ current: Record<string, unknown> }>(themeDir, 'config/settings_data.json').current
const headerGroup = readThemeJson<ThemeTemplate>(themeDir, 'sections/header-group.json')
const footerGroup = readThemeJson<ThemeTemplate>(themeDir, 'sections/footer-group.json')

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
log(`menus: ${menus.length} (${data.menus?.length ? 'export' : existsSync(fallbackFile) ? fallbackFile : 'none'})`)

const { docs: categories } = await payload.find({ collection: 'categories', pagination: false, select: { slug: true } })
const categoryHandles = new Set(categories.map((c) => c.slug))
const path = (url: unknown) => (str(url) ? shopifyPath(str(url), categoryHandles) : '')
const customLink = (label: string, url: unknown) => ({ type: 'custom' as const, label, url: path(url) || '/' })

// ── Header ─────────────────────────────────────────────────────────────────────────────────────────
const sectionOf = (group: ThemeTemplate, type: string) => sectionsOf(group).find((s) => s.type === type)

const announcementSection = sectionOf(headerGroup, 'announcement-bar')
const headerSection = sectionOf(headerGroup, 'header')
const marqueeSection = sectionOf(headerGroup, 'marquee')
const mainMenu = menu(headerSection?.settings?.menu ?? 'main-menu')

const header: Partial<Header> = {
  logo: await image(settings.logo, data.shop.name),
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
  marquee: marqueeSection ? blocksOf(marqueeSection).map((b) => ({ text: htmlToText(b.settings?.text) })) : [],
  searchTerms: headerSection
    ? blocksOf(headerSection)
        .filter((b) => b.type === 'search_term')
        .map((b) => ({ term: str(b.settings?.term) }))
    : [],
}
await payload.updateGlobal({ slug: 'header', data: header, context: noRevalidate })
log(
  `header: logo ${header.logo ? 'yes' : 'no'}, ${header.announcements?.length} announcements, ` +
    `${header.navItems?.length} menu items, ${header.marquee?.length} marquee phrases, ${header.searchTerms?.length} search terms`,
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
  about: htmlToText(footerBlocks.find((b) => b.type === 'brand')?.settings?.text).replace(/\*\*/g, '') || null,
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
// (templates/index.json → the `home` page's blocks; added with the home blocks.)

// Ask the running storefront to drop its caches (this script runs outside Next).
const serverUrl = process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000'
try {
  const res = await fetch(`${serverUrl}/next/revalidate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-revalidate-secret': process.env.PAYLOAD_SECRET ?? '' },
    body: JSON.stringify({ tags: ['global_header', 'global_footer'], paths: ['/'] }),
  })
  log(res.ok ? 'storefront caches cleared' : `storefront revalidate: HTTP ${res.status}`)
} catch {
  payload.logger.warn(`storefront at ${serverUrl} not reachable; its caches refresh on restart`)
}

log('done')
process.exit(0)
