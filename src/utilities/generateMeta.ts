// Builds Next metadata for a page, post or product from its SEO fields: title, description, canonical (the page's
// own path), Open Graph (absolute URL, site name, uk_UA, the SEO image or the shop's card with the title); without its own description
// the shop's «about» text. The home page gets the
// shop name as its whole title. Uses lib/seo.
import type { Metadata } from 'next'

import { absUrl, defaultOgImage, seoTitle, siteName } from '@/lib/seo'
import { getCachedGlobal } from '@/utilities/getGlobals'

import type { Page, Post, Product } from '../payload-types'

import { mergeOpenGraph } from './mergeOpenGraph'

export const generateMeta = async (args: {
  doc: Page | Post | Product | null
  path?: string
}): Promise<Metadata> => {
  const { doc, path } = args || {}
  const image =
    typeof doc?.meta?.image === 'object' && doc.meta.image !== null && 'url' in doc.meta.image
      ? doc.meta.image
      : null
  const home = path === '/'
  const title = doc?.meta?.title || doc?.title || siteName()
  // No SEO description of its own (the home page, an info page): the shop's «about» text from the Footer global
  const description =
    doc?.meta?.description || (await getCachedGlobal('footer', 0)()).about || undefined

  return {
    ...(home
      ? { title: { absolute: doc?.meta?.title || siteName() } }
      : { title: seoTitle(doc?.meta?.title, doc?.title || siteName()) }),
    description,
    ...(path ? { alternates: { canonical: path } } : {}),
    openGraph: mergeOpenGraph({
      title,
      ...(description ? { description } : {}),
      ...(path ? { url: absUrl(path) } : {}),
      images: image?.url
        ? [{ url: absUrl(image.url), alt: image.alt || title }]
        : await defaultOgImage(home ? undefined : doc?.title || title),
    }),
  }
}
