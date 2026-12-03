// Storefront header (server): reads the cached Header global (logo populated), the mega menu's pictures
// (lib/menuThumbs.server, when «Широке меню з фото» is on) and the site name, renders HeaderClient. Styles for the
// running line live in index.css.
import { menuThumbs } from '@/lib/menuThumbs.server'
import { getCachedGlobal } from '@/utilities/getGlobals'

import './index.css'
import { HeaderClient } from './index.client'

export async function Header() {
  const header = await getCachedGlobal('header', 1)()
  const thumbs = header.megaPhotos !== false ? await menuThumbs() : {}

  return <HeaderClient header={header} siteName={process.env.SITE_NAME || 'Магазин'} thumbs={thumbs} />
}
