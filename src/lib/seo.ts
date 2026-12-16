// SEO helpers shared by the storefront pages: the shop's name and absolute URLs (SITE_NAME, NEXT_PUBLIC_SERVER_URL),
// robots for listing pages (filters, sorting, «load more» pages and searches: noindex, follow — their content repeats
// the clean page, which stays canonical), the default share image (a card with the page title, lib/ogCard) and schema.org JSON-LD
// builders: Organization (name, logo, contacts, socials from the Footer global), WebSite with the search action,
// BreadcrumbList. Server only (reads cached globals); rendered with components/JsonLd.
import type { Metadata } from 'next'

import type { Footer, Header, Media } from '@/payload-types'
import { getCachedGlobal } from '@/utilities/getGlobals'

import { OG_SIZE, ogCardPath } from './ogCard'

export const siteName = () => process.env.SITE_NAME || 'Магазин'
export const siteUrl = () =>
  (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000').replace(/\/$/, '')
export const absUrl = (path?: string | null) =>
  !path
    ? siteUrl()
    : /^https?:\/\//.test(path)
      ? path
      : `${siteUrl()}${path.startsWith('/') ? '' : '/'}${path}`

/**
 * The page title from an SEO field: as is when it already names the shop or the « | shop» suffix would push it past
 * 60 characters (what the admin preview shows is what Google gets), else with the layout's « | shop» template.
 */
export function seoTitle(meta: string | null | undefined, fallback: string): Metadata['title'] {
  const t = meta?.trim()
  if (!t) return fallback
  const shop = siteName()
  return t.includes(shop) || t.length + 3 + shop.length > 60 ? { absolute: t } : t
}

/** Open Graph fields every page shares (Next replaces a parent's openGraph as a whole, so pages spread this in). */
export const ogBase = () => ({ siteName: siteName(), locale: 'uk_UA', type: 'website' as const })

/** Metadata of a page without SEO fields of its own (quiz, gift card, bundles): canonical, Open Graph with its URL. */
export async function staticPageMeta(
  path: string,
  title: string,
  description: string,
): Promise<Metadata> {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      ...ogBase(),
      title,
      description,
      url: absUrl(path),
      images: await defaultOgImage(title),
    },
  }
}

/** A listing with filters, sorting, a later «load more» page or a search: keep it out of the index, follow links. */
const LISTING_KEYS = [
  'form',
  'purpose',
  'features',
  'brand',
  'category',
  'opt',
  'min',
  'max',
  'stock',
  'sale',
  'rating',
  'sort',
  'page',
  'q',
  'tag',
  'tags',
]
export function listingRobots(
  params: Record<string, string | string[] | undefined>,
): Metadata['robots'] | undefined {
  const narrowed = Object.entries(params).some(
    ([k, v]) => LISTING_KEYS.includes(k) && (Array.isArray(v) ? v.length > 0 : !!v),
  )
  return narrowed ? { index: false, follow: true } : undefined
}

const mediaUrl = (m: unknown) =>
  m && typeof m === 'object' && (m as Media).url ? absUrl((m as Media).url!) : undefined

/** The share image when a page has none of its own: the shop's card with the page title (lib/ogCard, app/og). */
export async function defaultOgImage(title?: string) {
  const t = title?.trim() || siteName()
  return [{ url: absUrl(ogCardPath(t)), ...OG_SIZE, alt: t }]
}

export async function organizationLd() {
  const [header, footer] = (await Promise.all([
    getCachedGlobal('header', 1)(),
    getCachedGlobal('footer', 0)(),
  ])) as [Header, Footer]
  const c = footer.contacts ?? {}
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: siteName(),
    url: siteUrl(),
    ...(mediaUrl(header.logo) ? { logo: mediaUrl(header.logo) } : {}),
    ...(footer.about ? { description: footer.about } : {}),
    ...(c.email ? { email: c.email } : {}),
    ...(c.phone ? { telephone: c.phone } : {}),
    ...(c.address
      ? { address: { '@type': 'PostalAddress', streetAddress: c.address, addressCountry: 'UA' } }
      : {}),
    ...(c.phone || c.email
      ? {
          contactPoint: {
            '@type': 'ContactPoint',
            contactType: 'customer service',
            ...(c.phone ? { telephone: c.phone } : {}),
            ...(c.email ? { email: c.email } : {}),
            areaServed: 'UA',
            availableLanguage: ['uk'],
          },
        }
      : {}),
    ...(footer.socials?.length
      ? { sameAs: footer.socials.map((s) => s.url).filter((u) => /^https?:\/\//.test(u)) }
      : {}),
  }
}

export const websiteLd = () => ({
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: siteName(),
  url: siteUrl(),
  inLanguage: 'uk',
  potentialAction: {
    '@type': 'SearchAction',
    target: { '@type': 'EntryPoint', urlTemplate: `${siteUrl()}/search?q={search_term_string}` },
    'query-input': 'required name=search_term_string',
  },
})

/** Breadcrumbs from the shop's home: [{ name, path }] → BreadcrumbList (the last item is the page itself). */
export function breadcrumbLd(items: { name: string; path?: string | null }[]) {
  const list = [{ name: 'Головна', path: '/' }, ...items]
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: list.map((x, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: x.name,
      ...(x.path ? { item: absUrl(x.path) } : {}),
    })),
  }
}
