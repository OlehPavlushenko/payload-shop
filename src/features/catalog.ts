// The shop's switchable features (docs/ARCHITECTURE.md, step 1) = the «Додатки» (apps) of the admin: what each one
// is called, what it gives and which parts of the code belong to it. Two levels: the developer decides which apps a
// shop may have (clients/<client>/client.config.ts — off there = not offered at all), the owner turns the offered
// ones on or off in «Налаштування → Додатки» (global shop-apps; `defaultOn` until the owner chooses). lib/features
// reads both. Turning one off never changes the database: its collections, globals, tabs and blocks stay in the schema (so
// every client runs the same migrations) and are hidden instead — plugins/features hides them in the admin, the
// menu (lib/admin/menu `feature`), the block chooser and the parts' tabs or groups; its pages and API answer 404; its storefront parts render
// nothing. Plain data, safe in the browser.

export const FEATURES = {
  quiz: {
    label: 'Підбір за 30 секунд',
    text: 'Квіз на сторінці /quiz і блок-тизер на сторінках.',
    defaultOn: true,
    manage: { href: '/admin/globals/quiz', label: 'Питання й результати' },
    globals: ['quiz'],
    blocks: ['quizTeaser'],
  },
  chat: {
    label: 'Чат на сайті',
    text: 'Вікно чату в плаваючій кнопці, відповіді з Telegram, «Клієнти → Чати».',
    defaultOn: true,
    manage: { href: '/admin/collections/chat-threads', label: 'Чати' },
    collections: ['chat-threads'],
    parts: [{ global: 'footer', path: 'contactButton.chat' }],
  },
  feeds: {
    label: 'Фіди для маркетплейсів',
    text: 'Посилання з товарами для Facebook та Instagram, Rozetka, Prom і Hotline (XML, оновлюються щогодини), категорії маркетплейсів у категоріях.',
    defaultOn: false,
    manage: { href: '/admin/settings#feeds', label: 'Посилання для майданчиків' },
    parts: [{ collection: 'categories', path: 'marketplaces' }],
  },
  merchant: {
    label: 'Google Merchant Center',
    text: 'Товари магазину в Google Покупках і рекламі: зміни ціни й наявності надходять у Google за кілька секунд, а тут видно, які товари Google показує, а які відхилив і чому.',
    defaultOn: false,
    manage: { href: '/admin/globals/google-merchant', label: 'Підключити й переглянути статуси' },
    globals: ['google-merchant'],
    parts: [{ collection: 'categories', path: 'marketplaces' }],
  },
  popups: {
    label: 'Промо-попап і колесо фортуни',
    text: 'Попап з підпискою за знижку й колесо з призами (налаштування «Попапи, cookie, пошук»).',
    defaultOn: true,
    manage: { href: '/admin/globals/promo', label: 'Налаштувати попап і колесо' },
    parts: [
      { global: 'promo', path: 'popup' },
      { global: 'promo', path: 'wheel' },
    ],
  },
} satisfies Record<string, FeatureDef>

export type FeatureDef = {
  label: string
  /** What the owner gets, one or two sentences («Додатки» card). */
  text: string
  /** On until the owner switches it in «Додатки». */
  defaultOn: boolean
  /** Where the app is set up once it is on («Додатки» card link). */
  manage?: { href: string; label: string }
  /** Collections that belong to it (hidden in the admin when off). */
  collections?: string[]
  /** Globals that belong to it (hidden in the admin when off). */
  globals?: string[]
  /** Named tabs or groups of a global or a collection that belong to it (hidden when off), by their field path
   * («contactButton.chat»). */
  parts?: PartDef[]
  /** Layout blocks that belong to it (not offered in the chooser, not rendered when off). */
  blocks?: string[]
}

export type PartDef = { path: string } & ({ global: string; collection?: undefined } | { collection: string; global?: undefined })

export type FeatureKey = keyof typeof FEATURES

/** What a client's config says: every feature offered or not (no default, so a new feature is a decision per client). */
export type ClientConfig = {
  /** The shop's name for the developer's notes. */
  name: string
  /** true = the owner sees it in «Додатки» and may turn it on; false = not offered (off, hidden). */
  features: Record<FeatureKey, boolean>
  /** The theme preset (src/themes/presets) when the «Тема сайту» global has none chosen. */
  theme?: string
}
