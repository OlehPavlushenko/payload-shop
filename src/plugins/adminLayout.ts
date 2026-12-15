// The admin's collections and globals in the shop's words (runs after every other plugin, so the ecommerce and
// form-builder collections are there): each gets the group of the menu section it sits under (lib/admin/menu — the
// one list ShopNav, «Налаштування» and this plugin read: Замовлення, Товари, Клієнти, Маркетинг, Контент,
// Налаштування, «Службове» for the tables a manager doesn't open), is ordered like the menu, gets a Ukrainian name
// where Payload's default isn't one, and documents have no «API» tab. Payload Plugin; uses lib/admin/menu.
import type { CollectionConfig, Config, GlobalConfig, Plugin } from 'payload'

import { menuGroups } from '@/lib/admin/menu'

type Place = { label?: { singular: string; plural: string }; description?: string }

const COLLECTIONS: Record<string, Place> = {
  'form-submissions': {
    label: { singular: 'Повідомлення', plural: 'Повідомлення з сайту' },
    description:
      'Що покупці пишуть через форму «Напишіть нам» на сторінці «Контакти» (та інші форми сайту). Нове повідомлення одразу приходить менеджерам у Telegram. Створювати їх вручну не потрібно.',
  },
  categories: { label: { singular: 'Категорія', plural: 'Категорії й бренди' } },
  discounts: { label: { singular: 'Знижка', plural: 'Знижки й промокоди' } },
  users: {
    label: { singular: 'Акаунт', plural: 'Акаунти' },
    description: 'Адміністратори й покупці з кабінетом.',
  },
  forms: { label: { singular: 'Форма', plural: 'Форми сайту' } },
  exports: { label: { singular: 'Експорт', plural: 'Експорти (CSV)' } },
  imports: { label: { singular: 'Імпорт', plural: 'Імпорти (CSV)' } },
}

const GROUPS = menuGroups()
const ORDER = [...GROUPS.collections.keys()]
const rank = (slug: string) => {
  const i = ORDER.indexOf(slug)
  return i === -1 ? ORDER.length : i
}

const placeCollection = (c: CollectionConfig): CollectionConfig => {
  const p = COLLECTIONS[c.slug] ?? {}
  const group = GROUPS.collections.get(c.slug)?.group
  return {
    ...c,
    ...(p.label ? { labels: p.label } : {}),
    admin: {
      ...c.admin,
      ...(group ? { group } : {}),
      ...(p.description ? { description: p.description } : {}),
    },
  }
}

const placeGlobal = (g: GlobalConfig): GlobalConfig => {
  // A global's name is its link's text in the menu or on the settings page
  const place = GROUPS.globals.get(g.slug)
  return place ? { ...g, label: place.label, admin: { ...g.admin, group: place.group } } : g
}

// No «API» tab on documents (raw JSON is for developers; they use /api directly)
const noApiTab = <T extends CollectionConfig | GlobalConfig>(c: T): T => ({
  ...c,
  admin: { ...c.admin, hideAPIURL: true },
})

export const adminLayout: Plugin = (config: Config): Config => ({
  ...config,
  collections: [...(config.collections ?? [])]
    .map(placeCollection)
    .map(noApiTab)
    .sort((a, b) => rank(a.slug) - rank(b.slug)),
  globals: (config.globals ?? []).map(placeGlobal).map(noApiTab),
})
