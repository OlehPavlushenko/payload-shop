// «Cookie-банер» global (Налаштування; admin pass 2026-12-14 moved it out of «Попапи, колесо, пошук» — it is the
// site's consent notice, not marketing): on / off, heading and text of the banner (components/CookieBanner, shown by
// components/Promo). The consent choice itself gates the ad tags (components/AdPixels). Data moved from promo.cookies
// by the migration 20261214_120000_search_panel_cookie_banner. Content editors; the storefront cache is dropped on save.
import type { GlobalConfig } from 'payload'

import { allow } from '@/access/roles'

import { revalidateGlobal } from './revalidateGlobal'

export const CookieBanner: GlobalConfig = {
  slug: 'cookie-banner',
  label: 'Cookie-банер',
  access: { read: () => true, update: allow('content') },
  admin: {
    description:
      'Повідомлення про cookie внизу сайту. Від вибору покупця залежить, чи вмикаються рекламні пікселі (Google, Meta, TikTok).',
  },
  fields: [
    { name: 'enabled', type: 'checkbox', label: 'Показувати банер', defaultValue: true },
    { name: 'heading', type: 'text', label: 'Заголовок' },
    { name: 'text', type: 'textarea', label: 'Текст' },
  ],
  hooks: { afterChange: [revalidateGlobal] },
}
