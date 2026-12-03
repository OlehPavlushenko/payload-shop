// Default Open Graph metadata for the storefront (site name from SITE_NAME, Ukrainian locale), merged with
// page-specific values. Next replaces a parent's openGraph as a whole, so every page's openGraph goes through here.
// The share image falls back to the layout's (the shop logo, app/(app)/layout generateMetadata) when a page has none.
import type { Metadata } from 'next'

import { ogBase } from '@/lib/seo'

export const mergeOpenGraph = (og?: Partial<Metadata['openGraph']>): Metadata['openGraph'] => {
  return {
    ...ogBase(),
    ...og,
  } as Metadata['openGraph']
}
