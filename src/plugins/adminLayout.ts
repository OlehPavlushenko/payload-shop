// The admin's menu, organised by the shop's jobs like Shopify's (runs after every other plugin, so the
// ecommerce and form-builder collections are there): Продажі (orders, messages from the site), Каталог (products,
// categories and brands), Маркетинг (discounts, subscribers, popups), Контент (pages, blog, header, footer, media),
// Налаштування (checkout and delivery, accounts, forms), and «Службове» last for the plugin's tables a manager
// doesn't open (carts, transactions, addresses, variant tables — still reachable, product and order drawers use
// them). Collections and globals are reordered to that menu and get Ukrainian names; documents have no «API» tab. Payload Plugin, no imports
// besides its types.
import type { CollectionConfig, Config, GlobalConfig, Plugin } from 'payload'

type Place = { group: string; label?: { singular: string; plural: string } | string; description?: string }

const COLLECTIONS: Record<string, Place> = {
  orders: { group: 'Продажі' },
  'form-submissions': {
    group: 'Клієнти',
    label: { singular: 'Повідомлення', plural: 'Повідомлення з сайту' },
    description: 'Що покупці пишуть через форму «Напишіть нам» на сторінці «Контакти» (та інші форми сайту). Нове повідомлення одразу приходить менеджерам у Telegram. Створювати їх вручну не потрібно.',
  },
  products: { group: 'Каталог' },
  reviews: { group: 'Каталог' },
  suppliers: { group: 'Каталог' },
  categories: { group: 'Каталог', label: { singular: 'Категорія', plural: 'Категорії й бренди' } },
  'gift-cards': { group: 'Маркетинг' },
  'bonus-entries': { group: 'Клієнти' },
  'chat-threads': { group: 'Клієнти' },
  discounts: { group: 'Маркетинг', label: { singular: 'Знижка', plural: 'Знижки й промокоди' } },
  subscribers: { group: 'Маркетинг' },
  pages: { group: 'Контент' },
  posts: { group: 'Контент' },
  media: { group: 'Контент' },
  'shared-content': { group: 'Контент' },
  users: { group: 'Налаштування', label: { singular: 'Акаунт', plural: 'Акаунти' }, description: 'Адміністратори й покупці з кабінетом.' },
  redirects: { group: 'Налаштування' },
  forms: { group: 'Налаштування', label: { singular: 'Форма', plural: 'Форми сайту' } },
  'checkout-drafts': { group: 'Службове' },
  exports: { group: 'Службове', label: { singular: 'Експорт', plural: 'Експорти (CSV)' } },
  imports: { group: 'Службове', label: { singular: 'Імпорт', plural: 'Імпорти (CSV)' } },
  'product-stats': { group: 'Службове' },
  carts: { group: 'Службове' },
  transactions: { group: 'Службове' },
  addresses: { group: 'Службове' },
  variants: { group: 'Службове' },
  variantTypes: { group: 'Службове' },
  variantOptions: { group: 'Службове' },
}

const GLOBALS: Record<string, Place> = {
  promo: { group: 'Маркетинг', label: 'Попапи, колесо, пошук' },
  quiz: { group: 'Маркетинг', label: 'Підбір за 30 секунд' },
  bundles: { group: 'Маркетинг', label: 'Набори-конструктори' },
  header: { group: 'Контент', label: 'Шапка й меню' },
  footer: { group: 'Контент', label: 'Підвал' },
  'checkout-settings': { group: 'Налаштування', label: 'Оформлення й доставка' },
  'catalog-filters': { group: 'Налаштування', label: 'Фільтри каталогу' },
  'store-access': { group: 'Налаштування', label: 'Доступ до магазину' },
}

const ORDER = Object.keys(COLLECTIONS)
const rank = (slug: string) => {
  const i = ORDER.indexOf(slug)
  return i === -1 ? ORDER.length : i
}

const placeCollection = (c: CollectionConfig): CollectionConfig => {
  const p = COLLECTIONS[c.slug]
  if (!p) return c
  return {
    ...c,
    ...(p.label && typeof p.label === 'object' ? { labels: p.label } : {}),
    admin: { ...c.admin, group: p.group, ...(p.description ? { description: p.description } : {}) },
  }
}

const placeGlobal = (g: GlobalConfig): GlobalConfig => {
  const p = GLOBALS[g.slug]
  if (!p) return g
  return { ...g, ...(typeof p.label === 'string' ? { label: p.label } : {}), admin: { ...g.admin, group: p.group } }
}

// No «API» tab on documents (raw JSON is for developers; they use /api directly)
const noApiTab = <T extends CollectionConfig | GlobalConfig>(c: T): T => ({ ...c, admin: { ...c.admin, hideAPIURL: true } })

export const adminLayout: Plugin = (config: Config): Config => ({
  ...config,
  collections: [...(config.collections ?? [])].map(placeCollection).map(noApiTab).sort((a, b) => rank(a.slug) - rank(b.slug)),
  globals: (config.globals ?? []).map(placeGlobal).map(noApiTab),
})
