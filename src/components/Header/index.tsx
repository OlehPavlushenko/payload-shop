// Storefront header (server): reads the cached Header global (logo populated; the dropdowns of section items come
// from the category tree — lib/menuFromTree.server), the mega menu's pictures
// (lib/menuThumbs.server, when «Широке меню з фото» is on), the shop's phone (Footer global → contacts, shown in
// the checkout's short header), the popular search terms (global «Пошук на сайті»), the phone menu's «Допомога» (phone, hours, Telegram / Viber — blocks/Faq helpLinks)
// and the site name, renders HeaderClient. Links to apps that are off are left out (lib/features pathOn). Styles for the running line live in index.css.
import { helpLinks } from '@/blocks/Faq/Component'
import { menuThumbs } from '@/lib/menuThumbs.server'
import { pathOn } from '@/lib/features'
import { withTreeChildren } from '@/lib/menuFromTree.server'
import type { Footer } from '@/payload-types'
import { getCachedGlobal } from '@/utilities/getGlobals'

import './index.css'
import { HeaderClient } from './index.client'

export async function Header() {
  const [cached, footer, search] = await Promise.all([
    getCachedGlobal('header', 1)(),
    getCachedGlobal('footer', 1)() as Promise<Footer>,
    getCachedGlobal('search-panel', 0)(),
  ])
  // Links to an app that is off (/bundle, /quiz…) are left out (lib/features pathOn)
  const navItems = (cached.navItems ?? [])
    .filter((i) => pathOn(i.link?.url))
    .map((i) => ({ ...i, children: i.children?.filter((c) => pathOn(c.link?.url)) }))
  const header = {
    ...cached,
    searchTerms: search?.terms ?? [],
    navItems: await withTreeChildren(navItems),
  }
  const [thumbs, links] = await Promise.all([
    header.megaPhotos !== false ? menuThumbs() : {},
    helpLinks(),
  ])
  const help = { phone: footer.contacts?.phone, hours: footer.contacts?.hours, ...links }

  return (
    <HeaderClient
      header={header}
      help={help}
      phone={footer.contacts?.phone || undefined}
      siteName={process.env.SITE_NAME || 'Магазин'}
      thumbs={thumbs}
    />
  )
}
