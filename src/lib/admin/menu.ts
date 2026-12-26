// The admin's menu in one place (data only, no React): the sections with their sub-links (components/admin/ShopNav
// draws them), the «Налаштування» page's cards and its «Для розробника» tables (components/admin/Settings), and the
// group each collection / global gets in Payload (plugins/adminLayout: search, the default nav, the order). A new
// collection or global = one line here, in the section a manager would look for it. `job` = who sees it
// (access/roles); `badge` names a counter ShopNav reads; `also` = other pages that belong to the link; `feature` = shown only while that feature is on (lib/features).
// A link may carry a query (`/admin/theme?tab=pages`): it is current only while the address has the same values.
import type { Job } from '@/access/roles'
import type { FeatureKey } from '@/features/catalog'

export type Counts = {
  fresh: number
  waiting: number
  reviews: number
  chats: number
  remarks: number
}
export type MenuIcon =
  | 'house'
  | 'orders'
  | 'products'
  | 'customers'
  | 'marketing'
  | 'content'
  | 'look'
  | 'analytics'
  | 'remarks'
export type MenuSub = {
  href: string
  label: string
  badge?: keyof Counts
  job?: Job
  also?: string[]
  feature?: FeatureKey
}
export type MenuSection = {
  href: string
  label: string
  icon: MenuIcon
  badge?: keyof Counts
  job?: Job
  subs?: MenuSub[]
}

export const C = '/admin/collections'
export const G = '/admin/globals'

export const MENU: MenuSection[] = [
  { href: '/admin', label: 'Головна', icon: 'house' },
  {
    href: `${C}/orders`,
    label: 'Замовлення',
    icon: 'orders',
    job: 'orders',
    badge: 'fresh',
    subs: [
      { href: `${C}/orders`, label: 'Усі замовлення', also: ['/admin/orders/new'] },
      { href: '/admin/recovery', label: 'Незавершені', badge: 'waiting', feature: 'recovery' },
      {
        href: '/admin/subscriptions',
        label: 'Підписки',
        feature: 'subscriptions',
        also: [`${C}/subscriptions`],
      },
    ],
  },
  {
    href: `${C}/products`,
    label: 'Товари',
    icon: 'products',
    badge: 'reviews',
    subs: [
      { href: `${C}/products`, label: 'Усі товари' },
      { href: '/admin/catalog', label: 'Категорії й бренди', also: [`${C}/categories`] },
      {
        href: `${C}/reviews`,
        label: 'Відгуки',
        badge: 'reviews',
        job: 'reviews',
        feature: 'reviews',
      },
      { href: `${C}/suppliers`, label: 'Постачальники', job: 'content' },
      {
        href: `${G}/shop-import`,
        label: 'Переїзд з іншої платформи',
        job: 'setup',
        feature: 'migration',
      },
    ],
  },
  {
    href: '/admin/customers',
    label: 'Клієнти',
    icon: 'customers',
    job: 'orders',
    badge: 'chats',
    subs: [
      { href: `${C}/chat-threads`, label: 'Чати', badge: 'chats', feature: 'chat' },
      {
        href: '/admin/assistant',
        label: 'Навчання помічника',
        feature: 'chat',
        also: [`${C}/chat-knowledge`],
      },
      { href: '/admin/customers', label: 'Покупці' },
      { href: `${C}/subscribers`, label: 'Підписники' },
      { href: `${C}/form-submissions`, label: 'Повідомлення з сайту' },
      { href: `${C}/bonus-entries`, label: 'Бонуси' },
    ],
  },
  {
    href: `${C}/discounts`,
    label: 'Маркетинг',
    icon: 'marketing',
    subs: [
      { href: `${C}/discounts`, label: 'Знижки й промокоди', job: 'content' },
      { href: `${C}/gift-cards`, label: 'Подарункові сертифікати', job: 'orders' },
      { href: `${G}/promo`, label: 'Попапи й колесо', job: 'content' },
      { href: `${G}/quiz`, label: 'Підбір за 30 секунд', job: 'content', feature: 'quiz' },
      { href: `${G}/bundles`, label: 'Набори-конструктори', job: 'content', feature: 'bundles' },
      { href: `${G}/ad-tracking`, label: 'Реклама й конверсії', job: 'setup', feature: 'ads' },
      { href: `${C}/ab-tests`, label: 'Експерименти (A/B)', job: 'analytics', feature: 'abTests' },
    ],
  },
  {
    href: `${C}/pages`,
    label: 'Контент',
    icon: 'content',
    job: 'content',
    subs: [
      { href: `${C}/pages`, label: 'Сторінки' },
      { href: `${C}/posts`, label: 'Блог' },
      { href: '/admin/blog-plan', label: 'План блогу', also: [`${C}/blog-topics`] },
      { href: `${C}/shared-content`, label: 'Спільні блоки' },
      { href: `${C}/media`, label: 'Медіа' },
    ],
  },
  // How the storefront looks: the page builder and the theme (one view, ThemeEditor, ?tab=pages), header, footer
  {
    href: '/admin/theme?tab=pages',
    label: 'Вигляд сайту',
    icon: 'look',
    job: 'content',
    subs: [
      { href: '/admin/theme?tab=pages', label: 'Конструктор сторінок' },
      { href: '/admin/theme', label: 'Тема й логотип' },
      { href: `${G}/header`, label: 'Шапка й меню' },
      { href: `${G}/footer`, label: 'Підвал' },
      { href: `${G}/search-panel`, label: 'Пошук на сайті' },
    ],
  },
  { href: '/admin/analytics', label: 'Аналітика', icon: 'analytics', job: 'analytics' },
  // What testers and the team noted on the site (collections/Remarks, components/Remarks); badge = new ones
  {
    href: '/admin/remarks',
    label: 'Зауваження',
    icon: 'remarks',
    job: 'remarks',
    badge: 'remarks',
  },
]

/** «Налаштування» (/admin/settings): the cards. */
export const SETTINGS_CARDS: { href: string; title: string; text: string; job?: Job }[] = [
  {
    href: '/admin/apps',
    title: 'Додатки',
    text: 'Що ввімкнено в магазині: відгуки, набори, бонуси, сертифікати, чат, квіз, SMS та інше. Увімкнути чи вимкнути — одним перемикачем.',
    job: 'setup',
  },
  {
    href: `${G}/checkout-settings`,
    title: 'Оформлення й доставка',
    text: 'Перевізники, способи оплати, безкоштовна доставка, сповіщення в Telegram, фіскальні чеки, реквізити.',
    job: 'owner',
  },
  {
    href: `${G}/catalog-filters`,
    title: 'Фільтри каталогу',
    text: 'Які фільтри бачать покупці, в якому порядку і як: чекбокси, плитки, перемикачі, швидкі чіпи над товарами.',
    job: 'content',
  },
  {
    href: `${G}/store-access`,
    title: 'Доступ до магазину',
    text: 'Закрити магазин до запуску: сторінка «Скоро відкриття», пароль для перегляду, зворотний відлік.',
    job: 'owner',
  },
  {
    href: `${C}/users`,
    title: 'Акаунти й ролі',
    text: 'Хто працює в адмінці (власник, менеджер, контент-менеджер) і покупці з особистим кабінетом.',
    job: 'owner',
  },
  {
    href: `${C}/redirects`,
    title: 'Переадресації',
    text: 'Старі адреси сторінок → нові, щоб не губити відвідувачів і позиції в Google.',
    job: 'content',
  },
  {
    href: `${G}/search-engines`,
    title: 'Пошукові системи й ШІ',
    text: 'Google, Bing і ШІ-асистенти: дозволи для ботів, коди підтвердження сайту, опис магазину для ШІ (llms.txt).',
    job: 'content',
  },
  {
    href: `${G}/ai-settings`,
    title: 'Штучний інтелект',
    text: 'Claude для текстів і SEO: модель, ліміт на місяць і скільки вже витрачено.',
    job: 'owner',
  },
  {
    href: `${G}/cookie-banner`,
    title: 'Cookie-банер',
    text: 'Повідомлення про cookie: увімкнути, заголовок і текст.',
    job: 'content',
  },
  {
    href: `${C}/forms`,
    title: 'Форми сайту',
    text: '«Напишіть нам» та інші форми: поля, лист після відправки.',
    job: 'content',
  },
  {
    href: '/admin/account',
    title: 'Мій профіль',
    text: 'Ваше ім’я, пошта, пароль, мова й тема адмінки.',
  },
]

/** «Налаштування → Для розробника»: tables that fill themselves (owner only). */
export const SETTINGS_TECH: { href: string; title: string }[] = [
  { href: `${C}/checkout-drafts`, title: 'Чернетки оформлень' },
  { href: `${C}/product-stats`, title: 'Статистика товарів (по днях)' },
  { href: `${C}/speed-stats`, title: 'Швидкість сайту (по днях)' },
  { href: `${C}/ab-stats`, title: 'Лічильники A/B-тестів (по днях)' },
  { href: `${C}/product-watches`, title: 'Підписки на товари' },
  { href: `${C}/review-photos`, title: 'Фото відгуків' },
  { href: `${C}/carts`, title: 'Кошики' },
  { href: `${C}/transactions`, title: 'Транзакції' },
  { href: `${C}/addresses`, title: 'Адреси' },
  { href: `${C}/variants`, title: 'Варіанти товарів' },
  { href: `${C}/variantTypes`, title: 'Типи варіантів' },
  { href: `${C}/variantOptions`, title: 'Значення варіантів' },
  { href: `${C}/ai-usage`, title: 'Журнал ШІ (виклики Claude)' },
  { href: `${C}/sms-log`, title: 'Журнал SMS' },
  { href: `${C}/imports`, title: 'Імпорти (CSV)' },
  { href: `${C}/exports`, title: 'Експорти (CSV)' },
]

/** Every page that belongs to «Налаштування» (the menu's bottom item lights up there). */
export const SETTINGS_PAGES = [
  '/admin/settings',
  ...SETTINGS_CARDS.map((c) => c.href),
  ...SETTINGS_TECH.map((t) => t.href),
]

const slugOf = (href: string) => {
  const m = /^\/admin\/(collections|globals)\/([^/?#]+)/.exec(href)
  return m ? { kind: m[1] as 'collections' | 'globals', slug: m[2] } : null
}

/**
 * Payload's group of each collection and global, in menu order: the section it sits under, «Налаштування» for the
 * settings cards, «Службове» for the developer tables; with the link's text (a global's name). Places missing here
 * keep their own group.
 */
export function menuGroups() {
  type Place = { group: string; label: string }
  const out = { collections: new Map<string, Place>(), globals: new Map<string, Place>() }
  const put = (href: string, group: string, label: string) => {
    const s = slugOf(href)
    if (s && !out[s.kind].has(s.slug)) out[s.kind].set(s.slug, { group, label })
  }
  for (const s of MENU) {
    put(s.href, s.label, s.label)
    for (const x of s.subs ?? [])
      for (const h of [x.href, ...(x.also ?? [])]) put(h, s.label, x.label)
  }
  for (const c of SETTINGS_CARDS) put(c.href, 'Налаштування', c.title)
  for (const t of SETTINGS_TECH) put(t.href, 'Службове', t.title)
  return out
}
