// Payload config: SQLite, Lexical editor, collections and globals, admin in Ukrainian (English as fallback), the
// nightly data clean-up job (lib/retention.server), folders for the media library.
import { sqliteAdapter } from '@payloadcms/db-sqlite'
import { en } from '@payloadcms/translations/languages/en'
import { uk } from '@payloadcms/translations/languages/uk'
import {
  BoldFeature,
  EXPERIMENTAL_TableFeature,
  IndentFeature,
  ItalicFeature,
  LinkFeature,
  OrderedListFeature,
  UnderlineFeature,
  UnorderedListFeature,
  lexicalEditor,
} from '@payloadcms/richtext-lexical'
import path from 'path'
import { buildConfig, type SanitizedConfig } from 'payload'
import { fileURLToPath } from 'url'

import { Categories } from '@/collections/Categories'
import { Discounts } from '@/collections/Discounts'
import { DiscountCodes } from '@/collections/DiscountCodes'
import { Media } from '@/collections/Media'
import { Pages } from '@/collections/Pages'
import { Posts } from '@/collections/Posts'
import { Subscribers } from '@/collections/Subscribers'
import { Users } from '@/collections/Users'
import { Footer } from '@/globals/Footer'
import { Header } from '@/globals/Header'
import { Promo } from '@/globals/Promo'
import { SearchPanel } from '@/globals/SearchPanel'
import { CookieBanner } from '@/globals/CookieBanner'
import { CheckoutSettings } from '@/globals/CheckoutSettings'
import { CatalogFilters } from '@/globals/CatalogFilters'
import { Quiz } from '@/globals/Quiz'
import { Bundles } from '@/globals/Bundles'
import { StoreAccess } from '@/globals/StoreAccess'
import { SiteTheme } from '@/globals/SiteTheme'
import { AiSettings } from '@/globals/AiSettings'
import { SearchEngines } from '@/globals/SearchEngines'
import { loadAppChoices, ShopApps } from '@/globals/ShopApps'
import { GoogleMerchant } from '@/globals/GoogleMerchant'
import { AdTracking } from '@/globals/AdTracking'
import { ShopImport } from '@/globals/ShopImport'
import { AiUsage } from '@/collections/AiUsage'
import { CheckoutDrafts } from '@/collections/CheckoutDrafts'
import { ProductStats } from '@/collections/ProductStats'
import { Reviews } from '@/collections/Reviews'
import { SmsLog } from '@/collections/SmsLog'
import { Remarks } from '@/collections/Remarks'
import { Subscriptions } from '@/collections/Subscriptions'
import { AbStats, AbTests } from '@/collections/AbTests'
import { can } from '@/access/roles'
import { ChatKnowledge } from '@/collections/ChatKnowledge'
import { SharedContent } from '@/collections/SharedContent'
import { plugins } from './plugins'
import { adminLayout } from './plugins/adminLayout'
import { tidyColumns } from './plugins/tidyColumns'
import { saveBar } from './plugins/saveBar'
import { features } from './plugins/features'
import { nodemailerAdapter } from '@payloadcms/email-nodemailer'
import { ProductWatches } from '@/collections/ProductWatches'
import { ChatThreads } from '@/collections/ChatThreads'
import { ReviewPhotos } from '@/collections/ReviewPhotos'
import { GiftCards } from '@/collections/GiftCards'
import { Suppliers } from '@/collections/Suppliers'
import { ChangeLog } from '@/collections/ChangeLog'
import { BonusEntries } from '@/collections/BonusEntries'
import { optimizeDb } from '@/lib/db/optimize.server'
import { slowSqlLog } from '@/lib/db/slowLog.server'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

// SMTP_FROM: «shop@domain» or «Name <shop@domain>»
const fromParts = (() => {
  const raw = (process.env.SMTP_FROM ?? '').trim()
  const m = raw.match(/^"?([^"<]*?)"?\s*<([^<>\s]+)>$/)
  return m ? { name: m[1].trim(), address: m[2] } : { name: '', address: raw }
})()

// Payload adds the folder field to Media (and to the folders themselves) labelled «Folder» in plain text, with no
// translation key, and its Media column moves a photo for anyone who sees the list; the sanitized config is still read
// when the admin is drawn, so both are set here: the label «Папка», and in Media the column's Cell that only the content
// staff can click (components/admin/MediaFolders)
const folderFieldsInUkrainian = (config: SanitizedConfig): SanitizedConfig => {
  for (const collection of config.collections) {
    for (const field of [...collection.fields, ...collection.flattenedFields]) {
      if (!('name' in field) || field.name !== 'folder' || field.type !== 'relationship') continue
      field.label = 'Папка'
      if (collection.slug === 'media' && field.admin?.components) {
        field.admin.components.Cell = '@/components/admin/MediaFolders/FolderCell#MediaFolderCell'
      }
    }
  }
  return config
}

export default buildConfig({
  admin: {
    components: {
      // A line above the login form (components/BeforeLogin)
      beforeLogin: ['@/components/BeforeLogin#BeforeLogin'],
      // The shop's look: its logo and leaf icon instead of Payload's, Inter for the whole admin (styles: (payload)/custom.scss)
      graphics: {
        Logo: '@/components/admin/Graphics#ShopLogo',
        Icon: '@/components/admin/Graphics#ShopIcon',
      },
      // Inter for the whole admin; «Зауваження» on admin pages for the team and testers (components/Remarks/Admin);
      // the quick search on Ctrl+K / ⌘K (components/admin/CommandPalette); <html data-media-edit> for media folders
      providers: [
        '@/components/admin/AdminFont#AdminFont',
        '@/components/Remarks/Admin#AdminRemarks',
        '@/components/admin/CommandPalette#CommandPalette',
        '@/components/admin/MediaFolders/Rights#MediaEditFlag',
      ],
      // The shop's menu by jobs (Головна, Замовлення, Товари, Клієнти, Маркетинг, Контент, Аналітика, Налаштування)
      Nav: '@/components/admin/ShopNav#ShopNav',
      views: {
        // «Головна»: what needs attention, numbers, latest orders (instead of Payload's collection cards)
        dashboard: { Component: '@/components/admin/Dashboard#Dashboard' },
        settings: { Component: '@/components/admin/Settings#Settings', path: '/settings' },
        // «Налаштування → Додатки»: the owner switches the shop's apps (features/catalog)
        apps: { Component: '@/components/admin/Apps#Apps', path: '/apps' },
        theme: { Component: '@/components/admin/ThemeEditor#ThemeEditor', path: '/theme' },
        customers: { Component: '@/components/admin/Customers#Customers', path: '/customers' },
        recovery: { Component: '@/components/admin/Recovery#Recovery', path: '/recovery' },
        subscriptions: {
          Component: '@/components/admin/Subscriptions#Subscriptions',
          path: '/subscriptions',
        },
        newOrder: { Component: '@/components/admin/NewOrder#NewOrder', path: '/orders/new' },
        analytics: { Component: '@/components/admin/Analytics#Analytics', path: '/analytics' },
        // «Довідка»: docs/ADMIN-GUIDE.md as a page
        help: { Component: '@/components/admin/Help#Help', path: '/help' },
        catalog: { Component: '@/components/admin/CategoryTree#CategoryTree', path: '/catalog' },
        // «Зауваження» of testers and the team on the storefront pages (collections/Remarks)
        remarks: { Component: '@/components/admin/Remarks#RemarksView', path: '/remarks' },
        // «Навчання помічника»: the chat assistant's knowledge base and a test box (collections/ChatKnowledge)
        assistant: { Component: '@/components/admin/Assistant#AssistantView', path: '/assistant' },
      },
    },
    user: Users.slug,
    // Dates in lists and document headers: «5 грудня 2026, 15:21» (date-fns format)
    dateFormat: 'd MMMM yyyy, HH:mm',
    meta: { titleSuffix: ' · Адмінка магазину' },
  },
  // Folders for the media library only (collections/Media `folders: true`): one kind of folder (no «which
  // collections» choice), made and changed by the content staff, read by every staff member who picks photos
  folders: {
    collectionSpecific: false,
    collectionOverrides: [
      ({ collection }) => ({
        ...collection,
        labels: { singular: 'Папка', plural: 'Папки' },
        fields: collection.fields.map((field) =>
          'name' in field && field.name === 'name' ? { ...field, label: 'Назва папки' } : field,
        ),
        access: {
          read: ({ req: { user } }) => can(user, 'staff'),
          create: ({ req: { user } }) => can(user, 'content'),
          update: ({ req: { user } }) => can(user, 'content'),
          delete: ({ req: { user } }) => can(user, 'content'),
        },
      }),
    ],
  },
  collections: [
    Users,
    Pages,
    Posts,
    Categories,
    Media,
    Subscribers,
    Discounts,
    DiscountCodes,
    CheckoutDrafts,
    ProductStats,
    Reviews,
    ReviewPhotos,
    SharedContent,
    ProductWatches,
    GiftCards,
    BonusEntries,
    ChatThreads,
    ChatKnowledge,
    Suppliers,
    ChangeLog,
    AiUsage,
    SmsLog,
    Remarks,
    Subscriptions,
    AbTests,
    AbStats,
  ],
  // Email: the shop's SMTP (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM); without it a test Ethereal
  // inbox in development — each email's preview link is printed in the server log (lib/emails.server); in production
  // without SMTP nothing is sent.
  email: nodemailerAdapter({
    // SMTP_FROM may be «Name <address>»: Payload adds the name itself, so a whole «Name <address>» became
    // «SITE_NAME <Name <address>>» and SendPulse refused it (550 «Sender domain does not match», 2026-12-14)
    defaultFromAddress: fromParts.address || process.env.SMTP_USER || 'shop@example.com',
    defaultFromName: fromParts.name || process.env.SITE_NAME || 'Магазин',
    ...(process.env.SMTP_HOST
      ? {
          transportOptions: {
            host: process.env.SMTP_HOST,
            port: Number(process.env.SMTP_PORT || 465),
            secure: Number(process.env.SMTP_PORT || 465) === 465,
            auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
          },
        }
      : process.env.NODE_ENV === 'production'
        ? // A live shop without SMTP sends nothing out (no password-reset links on a public test inbox): the letter
          // is only built; set SMTP_* to deliver
          { transportOptions: { jsonTransport: true } as never }
        : {}),
  }),
  db: sqliteAdapter({
    client: {
      url: process.env.DATABASE_URL || '',
    },
    // The dev server syncs the schema; scripts (pnpm shopify:import) run with PAYLOAD_PUSH=false so a second
    // process doesn't race it on the same SQLite file. Production never pushes: the schema changes only through
    // the committed migrations in src/migrations (`pnpm migrate`).
    push: process.env.NODE_ENV !== 'production' && process.env.PAYLOAD_PUSH !== 'false',
    migrationDir: path.resolve(dirname, 'migrations'),
    // Several processes share the SQLite file (the server, imports, scripts): WAL lets reads run during a
    // write, and a writer waits up to 10 s for a lock instead of failing with SQLITE_BUSY.
    wal: true,
    busyTimeout: 10_000,
  }),
  editor: lexicalEditor({
    features: () => {
      return [
        UnderlineFeature(),
        BoldFeature(),
        ItalicFeature(),
        OrderedListFeature(),
        UnorderedListFeature(),
        LinkFeature({
          enabledCollections: ['pages'],
          fields: ({ defaultFields }) => {
            const defaultFieldsWithoutUrl = defaultFields.filter((field) => {
              if ('name' in field && field.name === 'url') return false
              return true
            })

            return [
              ...defaultFieldsWithoutUrl,
              {
                name: 'url',
                type: 'text',
                admin: {
                  condition: ({ linkType }) => linkType !== 'internal',
                },
                label: ({ t }) => t('fields:enterURL'),
                required: true,
              },
            ]
          },
        }),
        IndentFeature(),
        EXPERIMENTAL_TableFeature(),
      ]
    },
  }),
  //email: nodemailerAdapter(),
  endpoints: [],
  globals: [
    Header,
    Footer,
    Promo,
    SearchPanel,
    CookieBanner,
    CheckoutSettings,
    CatalogFilters,
    Quiz,
    Bundles,
    StoreAccess,
    SiteTheme,
    AiSettings,
    SearchEngines,
    ShopApps,
    GoogleMerchant,
    AdTracking,
    ShopImport,
  ],
  // The owner's «Додатки» choices into memory (lib/features featureOn is synchronous)
  // The apps' on/off state in memory, the slow SQL log when SQL_SLOW_MS is set, SQLite's planner statistics
  onInit: async (payload) => {
    await loadAppChoices(payload)
    slowSqlLog(payload)
    void optimizeDb(payload)
  },
  // Nightly clean-up (lib/retention.server): carts, unfinished checkouts, chats, form submissions and daily product
  // stats past their time. Scheduled at 03:30 server time, run by the in-process runner (a long-running Next server
  // on the VPS); JOBS_OFF=1 turns the runner off (e.g. the smoke-test server). `pnpm prune` runs it by hand.
  jobs: {
    // /api/payload-jobs/run by hand: the owner only (the built-in autoRun doesn't go through it)
    access: { run: ({ req }) => can(req.user, 'owner') },
    tasks: [
      {
        slug: 'pruneOldData',
        label: 'Очищення старих даних',
        retries: 1,
        schedule: [{ cron: '30 3 * * *', queue: 'nightly' }],
        handler: async ({ req }) => {
          const { pruneOldData } = await import('@/lib/retention.server')
          const removed = await pruneOldData(req.payload)
          req.payload.logger.info(`[retention] ${JSON.stringify(removed)}`)
          return { output: {} }
        },
      },
      {
        // Suppliers with «Оновлювати щодня»: prices and stock from their lists; managers get the summary in Telegram
        slug: 'supplierSync',
        label: 'Оновлення цін і залишків від постачальників',
        retries: 0,
        schedule: [{ cron: '0 5 * * *', queue: 'nightly' }],
        handler: async ({ req }) => {
          const { syncAllSuppliers } = await import('@/lib/suppliers/nightly.server')
          await syncAllSuppliers(req.payload)
          return { output: {} }
        },
      },
      {
        // Google Merchant Center (app «merchant»): the whole catalogue again + Google's statuses (lib/merchant)
        slug: 'merchantSync',
        label: 'Звірка товарів з Google Merchant Center',
        retries: 0,
        schedule: [{ cron: '30 5 * * *', queue: 'nightly' }],
        handler: async ({ req }) => {
          const { merchantNightly } = await import('@/lib/merchant/sync.server')
          await merchantNightly(req.payload)
          return { output: {} }
        },
      },
      {
        // «Підписка» (app subscriptions): reminders before each delivery, the end of pauses, no answer → a call or a skip
        slug: 'subscriptionsDaily',
        label: 'Підписки: нагадування й доставки',
        retries: 0,
        schedule: [{ cron: '0 10 * * *', queue: 'nightly' }],
        handler: async ({ req }) => {
          const { subscriptionsDaily } = await import('@/lib/subscriptionRemind.server')
          const done = await subscriptionsDaily(req.payload)
          req.payload.logger.info(`[subscriptions] ${JSON.stringify(done)}`)
          return { output: {} }
        },
      },
      {
        // «Курс закінчується» (CheckoutSettings.reorder): reminders to buy consumables again
        slug: 'reorderDaily',
        label: 'Нагадування про повторну покупку',
        retries: 0,
        schedule: [{ cron: '0 11 * * *', queue: 'nightly' }],
        handler: async ({ req }) => {
          const { reorderDaily } = await import('@/lib/reorder.server')
          const done = await reorderDaily(req.payload)
          req.payload.logger.info(`[reorder] ${JSON.stringify(done)}`)
          return { output: {} }
        },
      },
      {
        // «Відгук після отримання» (CheckoutSettings.reviewAsk): ask received orders' buyers for a review
        slug: 'reviewAskDaily',
        label: 'Прохання про відгук',
        retries: 0,
        schedule: [{ cron: '0 12 * * *', queue: 'nightly' }],
        handler: async ({ req }) => {
          const { reviewAskDaily } = await import('@/lib/reviewAsk.server')
          const done = await reviewAskDaily(req.payload)
          req.payload.logger.info(`[review ask] ${JSON.stringify(done)}`)
          return { output: {} }
        },
      },
      {
        // «Чат без відповіді»: a buyer waits 15+ minutes in working hours → the managers hear of it in Telegram, then
        // hourly while nobody answers (lib/chatRemind.server)
        slug: 'chatReminders',
        label: 'Нагадування про чати без відповіді',
        retries: 0,
        schedule: [{ cron: '*/15 * * * *', queue: 'nightly' }],
        handler: async ({ req }) => {
          const { remindUnansweredChats } = await import('@/lib/chatRemind.server')
          const done = await remindUnansweredChats(req.payload)
          if (done.reminded) req.payload.logger.info(`[chat reminders] ${JSON.stringify(done)}`)
          return { output: {} }
        },
      },
      {
        // «Отримане» from Nova Poshta tracking; refusals / returns → a Telegram alert (lib/checkout/npAutoStatus.server)
        slug: 'npTrackingHourly',
        label: 'Статуси Нової Пошти',
        retries: 0,
        schedule: [{ cron: '5 * * * *', queue: 'nightly' }],
        handler: async ({ req }) => {
          const { npTrackingRun } = await import('@/lib/checkout/npAutoStatus.server')
          const done = await npTrackingRun(req.payload)
          if (done.received || done.refused)
            req.payload.logger.info(`[np tracking] ${JSON.stringify(done)}`)
          return { output: {} }
        },
      },
    ],
    autoRun: [{ cron: '*/15 * * * *', queue: 'nightly' }],
    shouldAutoRun: () => process.env.JOBS_OFF !== '1',
  },
  i18n: {
    fallbackLanguage: 'uk',
    supportedLanguages: { uk, en },
    // Payload's Ukrainian templates that read badly with our labels («Шукати по Назва», «Створити новий Повідомлення»)
    translations: {
      uk: {
        // The SEO plugin's length hints, calm and in the manager's words: grey (custom.scss) instead of red
        // «Відсутнє», the link to Google's English article hidden (custom.scss); shared by products, categories, pages, posts
        'plugin-seo': {
          missing: 'Порожньо — підставимо самі',
          noImage: 'Порожньо — підставимо самі',
          good: 'Добре',
          almostThere: 'Майже',
          tooShort: 'Коротко',
          tooLong: 'Задовго',
          bestPractices: 'поради Google',
          lengthTipTitle: 'Google показує приблизно {{minLength}}–{{maxLength}} знаків заголовка',
          lengthTipDescription: 'Google показує приблизно {{minLength}}–{{maxLength}} знаків опису',
          characterCount: '{{current}} знаків',
          charactersToGo: ', можна ще {{characters}}',
          charactersTooMany: ', на {{characters}} задовго',
          charactersLeftOver: ', у межах',
        },
        general: {
          // Payload's «Ви бажаєте видалити {{label}} …» needs the label in the accusative; this form fits any label
          aboutToDelete: '{{label}} «<1>{{title}}</1>» буде видалено. Продовжити?',
          // the media folder view's «Створити документ» (only media live in folders here)
          document: 'Файл',
          // «Редагувати Папка» in a folder's ⋮ menu
          editLabel: 'Редагувати: {{label}}',
          searchBy: 'Пошук: {{label}}',
          saving: 'Збереження…',
          submitting: 'Збереження…',
          // the address (slug) field's lock button: «Розблокувати» read as «unlock what?»
          unlock: 'Змінити',
          lock: 'Готово',
          // An empty cell in admin tables: a quiet dash (Payload's «<Без Розділ>» read like an error)
          noLabel: '—',
          // The list header's «Все Товари» / «Сміття» (the trash of deleted products)
          all: 'Усі',
          trash: 'Видалені',
          // The trash is «Видалені» everywhere (Payload mixed «смітник» and «кошик», with straight quotes)
          aboutToTrash: 'Перемістити <1>{{title}}</1> у «Видалені»? Звідти його можна повернути.',
          aboutToTrashCount:
            'Перемістити у «Видалені» {{label}}: {{count}}? Звідти їх можна повернути.',
          aboutToPermanentlyDeleteTrash:
            'Видалити назавжди <0>{{count}}</0> <1>{{label}}</1> із «Видалених»? Повернути вже не вийде.',
          deletePermanently: 'Видалити назавжди, оминаючи «Видалені»',
          emptyTrash: 'Очистити «Видалені»',
          emptyTrashLabel: 'Очистити «Видалені»: {{label}}',
          noTrashResults: 'У «Видалених» порожньо.',
          titleTrashed: '«{{title}}» переміщено у «Видалені».',
          trashedCountSuccessfully: '{{label}}: {{count}} переміщено у «Видалені».',
          // After «Зберегти» / «Опублікувати»: one plain word (was «Успішно відредаговано.»)
          updatedSuccessfully: 'Збережено.',
          createNewLabel: 'Створити: {{label}}',
          // A new document's status line: «Створення нового Знижка» mixed genders; one form fits every collection
          creatingNewLabel: 'Новий запис: {{label}}',
          payloadSettings: 'Мова й тема',
          // Bulk edit drawer title («Редагування 1 Товар»)
          editingLabel_one: 'Змінити разом — {{label}}: {{count}}',
          editingLabel_many: 'Змінити разом — {{label}}: {{count}}',
          editingLabel_other: 'Змінити разом — {{label}}: {{count}}',
          // The eye button and the arrow button both said «Попередній перегляд»: name what each one does
          livePreview: 'Перегляд поруч із формою',
        },
        fields: {
          editLabel: 'Редагувати: {{label}}',
          addLabel: 'Додати: {{label}}',
          addNewLabel: 'Створити: {{label}}',
          // «Новий Сторінка» in relationship pickers: the same gender-free form as «Створити»
          newLabel: 'Створити: {{label}}',
        },
        // «Забули пароль?» in the admin: the countdown under the form is only the pause before another letter
        // Media folders: a photo moved to a folder (toast and the question before it)
        folder: {
          itemHasBeenMoved: '{{title}} — тепер у папці {{folderName}}',
          itemsMovedToFolder: '{{title}} — тепер у папці {{folderName}}',
          moveItemToFolderConfirmation: 'Перемістити <1>{{title}}</1> у папку <2>{{toFolder}}</2>?',
        },
        authentication: {
          checkYourEmailForPasswordReset:
            'Якщо така адреса є в магазині, на неї вже йде лист із кнопкою «Створити новий пароль». Посилання діє годину — поспішати не треба. Не бачите листа за кілька хвилин — перевірте «Спам». Новий лист скасовує посилання з попереднього.',
          resend: 'Надіслати лист ще раз',
        },
        // The list's status «Чернетка (має опубліковану версію)» took two lines in the products table
        version: {
          draftHasPublishedVersion: 'Є неопубліковані зміни',
          preview: 'Відкрити сторінку в новій вкладці',
        },
        // The redirects plugin has no Ukrainian
        'plugin-redirects': {
          customUrl: 'Своя адреса',
          documentToRedirect: 'Куди веде',
          fromUrl: 'Стара адреса (звідки)',
          internalLink: 'Сторінка, товар чи стаття сайту',
          redirectType: 'Тип переадресації',
          toUrlType: 'Куди переадресувати',
        },
      },
    },
  },
  plugins: [...plugins, features, adminLayout, tidyColumns, saveBar],
  secret: process.env.PAYLOAD_SECRET || '',
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  // Sharp is now an optional dependency -
  // if you want to resize images, crop, set focal point, etc.
  // make sure to install it and pass it to the config.
  // sharp,
}).then(folderFieldsInUkrainian)
