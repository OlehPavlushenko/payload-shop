// Storefront header (server): reads the cached Header global (logo populated), the mega menu's pictures
// (lib/menuThumbs.server, when «Широке меню з фото» is on), the shop's phone (Footer global → contacts, shown in
// the checkout's short header) and the site name, renders HeaderClient. Styles for the running line live in index.css.
import { menuThumbs } from '@/lib/menuThumbs.server'
import type { Footer } from '@/payload-types'
import { getCachedGlobal } from '@/utilities/getGlobals'

import './index.css'
import { HeaderClient } from './index.client'

export async function Header() {
  const [header, footer] = await Promise.all([
    getCachedGlobal('header', 1)(),
    getCachedGlobal('footer', 1)() as Promise<Footer>,
  ])
  const thumbs = header.megaPhotos !== false ? await menuThumbs() : {}

  return (
    <HeaderClient
      header={header}
      phone={footer.contacts?.phone || undefined}
      siteName={process.env.SITE_NAME || 'Магазин'}
      thumbs={thumbs}
    />
  )
}
