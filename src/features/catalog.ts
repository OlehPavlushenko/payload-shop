// The shop's switchable features (docs/ARCHITECTURE.md, step 1) = the «Додатки» (apps) of the admin: what each one
// is called, what it gives and which parts of the code belong to it. Two levels: the developer decides which apps a
// shop may have (clients/<client>/client.config.ts — off there = not offered at all), the owner turns the offered
// ones on or off in «Налаштування → Додатки» (global shop-apps; `defaultOn` until the owner chooses). lib/features
// reads both. Turning one off never changes the database: its collections, globals, tabs and blocks stay in the schema (so
// every client runs the same migrations) and are hidden instead — plugins/features hides them in the admin, the
// menu (lib/admin/menu `feature`), the block chooser and the parts' tabs or groups; its pages and API answer 404; its storefront parts render
// nothing. Plain data, safe in the browser.

import type { ShopFilters, ShopWords } from './words'

export const FEATURES = {
  quiz: {
    label: 'Підбір за 30 секунд',
    text: 'Квіз на сторінці /quiz і блок-тизер на сторінках.',
    defaultOn: true,
    manage: { href: '/admin/globals/quiz', label: 'Питання й результати' },
    globals: ['quiz'],
    blocks: ['quizTeaser'],
    paths: ['/quiz'],
  },
  quizAi: {
    label: 'Підбір з ШІ у квізі',
    text: 'Після відповідей у квізі ШІ підбирає товари з каталогу й пише «чому саме вам» до кожного. Якщо ШІ недоступний — звичайна добірка за правилами. Потрібні ключ ШІ й «Підбір за 30 секунд».',
    defaultOn: false,
    manage: { href: '/admin/globals/quiz', label: 'Налаштувати' },
    parts: [{ global: 'quiz', path: 'ai' }],
  },
  chat: {
    label: 'Чат на сайті',
    text: 'Вікно чату в плаваючій кнопці, відповіді з Telegram, «Клієнти → Чати».',
    defaultOn: true,
    manage: { href: '/admin/collections/chat-threads', label: 'Чати' },
    collections: ['chat-threads', 'chat-knowledge'],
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
  bundles: {
    label: 'Збери набір',
    text: 'Покупець складає свій набір зі знижкою за кількість (сторінки /bundle), готові набори, подарунок за повний набір, «Зробити подарунком» з пакуванням і листівкою, блок-тизер на сторінках.',
    defaultOn: true,
    manage: { href: '/admin/globals/bundles', label: 'Набори-конструктори' },
    globals: ['bundles'],
    blocks: ['bundleTeaser'],
    paths: ['/bundle'],
  },
  reviews: {
    label: 'Відгуки покупців',
    text: 'Відгуки з фото й зірками на сторінці товару, рейтинг на картках і в пошуку Google, стіна відгуків про магазин, модерація й відповіді в адмінці.',
    defaultOn: true,
    manage: { href: '/admin/collections/reviews', label: 'Відгуки на перевірці' },
    collections: ['reviews', 'review-photos'],
    blocks: ['reviewsWall'],
  },
  recovery: {
    label: 'Незавершені оформлення',
    text: 'Оформлення зберігається, щойно покупець ввів телефон чи e-mail; кнопка «Передзвоніть мені»; сповіщення в Telegram і сторінка «Незавершені» з посиланням, що відновлює кошик.',
    defaultOn: true,
    manage: { href: '/admin/recovery', label: 'Незавершені' },
    collections: ['checkout-drafts'],
  },
  ads: {
    label: 'Реклама й конверсії',
    text: 'Google Analytics 4, Google Ads, пікселі Meta й TikTok на сайті, а покупки — ще й прямо з сервера (Conversions API, Events API, Measurement Protocol, розширені конверсії, серверний GTM): реклама бачить продажі, навіть коли блокувальник чи iOS ріжуть піксель.',
    defaultOn: false,
    manage: { href: '/admin/globals/ad-tracking', label: 'Підключити рекламні кабінети' },
    globals: ['ad-tracking'],
  },
  migration: {
    label: 'Переїзд з іншої платформи',
    text: 'Товари з фото, варіантами й характеристиками, категорії та бренди з Prom, Horoshop, Rozetka чи WooCommerce одним файлом або посиланням на фід — і переадресації зі старих адрес, щоб не втратити позиції в Google.',
    defaultOn: false,
    manage: { href: '/admin/globals/shop-import', label: 'Перенести товари' },
    globals: ['shop-import'],
  },
  subscriptions: {
    label: 'Підписка на товари',
    text: 'Покупець оформлює товар підпискою зі знижкою й обирає, як часто привозити. За кілька днів до доставки він отримує нагадування й підтверджує її одним натиском: оплата карткою або при отриманні. Пропустити, перенести чи скасувати можна будь-коли. У замовленнях видно позначку «Підписка», а всі підписки зібрані в «Замовлення → Підписки».',
    defaultOn: false,
    manage: { href: '/admin/subscriptions', label: 'Підписки' },
    collections: ['subscriptions'],
    parts: [
      { global: 'checkout-settings', path: 'subscriptions' },
      { collection: 'products', path: 'subscription' },
    ],
    paths: ['/subscription'],
  },
  popups: {
    label: 'Промо-попап і колесо фортуни',
    text: 'Попап з підпискою за знижку й колесо з призами (налаштування «Маркетинг → Попапи й колесо»).',
    defaultOn: true,
    manage: { href: '/admin/globals/promo', label: 'Налаштувати попап і колесо' },
    parts: [
      { global: 'promo', path: 'popup' },
      { global: 'promo', path: 'wheel' },
    ],
  },
  abTests: {
    label: 'A/B-тести',
    text: 'Перевірка гіпотез: частина відвідувачів бачить інший варіант сторінки (секції) чи вигляду сайту, а «Експерименти» показують, який приносить більше замовлень і грошей, — з підказкою, коли висновку вже можна вірити, і кнопкою «Застосувати переможця».',
    defaultOn: true,
    manage: { href: '/admin/collections/ab-tests', label: 'Експерименти' },
    collections: ['ab-tests'],
  },
} satisfies Record<string, FeatureDef>

/** Built-in abilities that already have an «on» setting of their own (a group's `enabled` in a global): «Додатки»
 * lists them too, and its switch writes that same setting, so there is one switch, not two. Every shop has them
 * (no client.config entry); their code reads the setting as before. */
export const SETTING_APPS = {
  bonuses: {
    label: 'Бонуси (кешбек)',
    text: 'Зареєстровані покупці отримують бонуси з кожного замовлення й оплачують ними частину наступних. Баланс у кабінеті.',
    global: 'checkout-settings',
    group: 'bonuses',
    schemaDefault: true,
    manage: { href: '/admin/globals/checkout-settings', label: 'Відсоток і правила' },
  },
  giftCards: {
    label: 'Подарункові сертифікати',
    text: 'Сторінка /gift-card: покупець оплачує сертифікат карткою, отримувач одразу отримує код і розраховується ним на оформленні.',
    global: 'checkout-settings',
    group: 'giftCards',
    schemaDefault: true,
    manage: { href: '/admin/collections/gift-cards', label: 'Видані сертифікати' },
  },
  volume: {
    label: 'Більше — вигідніше',
    text: 'Знижка за кількість одного товару для всього магазину (напр. 2 шт. −5%, 3 шт. −10%): плитки на сторінці товару, знижка в кошику.',
    global: 'checkout-settings',
    group: 'volumeDefault',
    schemaDefault: false,
    manage: { href: '/admin/globals/checkout-settings', label: 'Сходинки знижки' },
  },
  installments: {
    label: 'Оплата частинами (інформація)',
    text: 'Бейдж «від N ₴/міс» і калькулятор на сторінці товару. Оплата через банк підключається окремо.',
    global: 'checkout-settings',
    group: 'installments',
    schemaDefault: true,
    manage: { href: '/admin/globals/checkout-settings', label: 'Місяці й сума' },
  },
  sms: {
    label: 'SMS покупцям',
    text: 'SMS про прийняте, відправлене (з ТТН) і скасоване замовлення через TurboSMS або SendPulse.',
    global: 'checkout-settings',
    group: 'sms',
    schemaDefault: false,
    manage: { href: '/admin/globals/checkout-settings', label: 'Тексти, відправник, тест' },
  },
} satisfies Record<string, SettingAppDef>

export type SettingAppDef = {
  label: string
  text: string
  global: 'checkout-settings'
  /** The group whose `enabled` checkbox is the switch. */
  group: string
  /** The checkbox's schema default (an untouched setting reads as this). */
  schemaDefault: boolean
  manage?: { href: string; label: string }
}
export type SettingAppKey = keyof typeof SETTING_APPS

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
  /** Its storefront addresses: menu links (header, footer) to them are left out while it is off (lib/features pathOn). */
  paths?: string[]
}

export type PartDef = { path: string } & (
  { global: string; collection?: undefined } | { collection: string; global?: undefined }
)

export type FeatureKey = keyof typeof FEATURES

/** What a client's config says: every feature offered or not (no default, so a new feature is a decision per client). */
export type ClientConfig = {
  /** The shop's name for the developer's notes. */
  name: string
  /** true = the owner sees it in «Додатки» and may turn it on; false = not offered (off, hidden). */
  features: Record<FeatureKey, boolean>
  /** The theme preset (src/themes/presets) when the «Тема сайту» global has none chosen. */
  theme?: string
  /** The shop's own words in the shared code (./words); the rest is neutral. */
  words?: Partial<ShopWords>
  /** The product's filter groups when they aren't the default ones (lib/productFilters). */
  filters?: ShopFilters
}
