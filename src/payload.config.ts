// Payload config: SQLite, Lexical editor, collections and globals, admin in Ukrainian (English as fallback), the
// scheduled jobs (./jobTasks), folders for the media library.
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

import { jobTasks } from './jobTasks'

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
import { BlogPlan } from '@/globals/BlogPlan'
import { SearchEngines } from '@/globals/SearchEngines'
import { loadAppChoices, ShopApps } from '@/globals/ShopApps'
import { GoogleMerchant } from '@/globals/GoogleMerchant'
import { AdTracking } from '@/globals/AdTracking'
import { ShopImport } from '@/globals/ShopImport'
import { AiUsage } from '@/collections/AiUsage'
import { CheckoutDrafts } from '@/collections/CheckoutDrafts'
import { ProductStats } from '@/collections/ProductStats'
import { SpeedStats } from '@/collections/SpeedStats'
import { Reviews } from '@/collections/Reviews'
import { SmsLog } from '@/collections/SmsLog'
import { Remarks } from '@/collections/Remarks'
import { Subscriptions } from '@/collections/Subscriptions'
import { AbStats, AbTests } from '@/collections/AbTests'
import { can } from '@/access/roles'
import { ChatKnowledge } from '@/collections/ChatKnowledge'
import { BlogTopics } from '@/collections/BlogTopics'
import { SharedContent } from '@/collections/SharedContent'
import { plugins } from './plugins'
import { adminLayout } from './plugins/adminLayout'
import { tidyColumns } from './plugins/tidyColumns'
import { saveBar } from './plugins/saveBar'
import { features } from './plugins/features'
import { guestAdmin } from './plugins/guestAdmin'
import { nodemailerAdapter } from '@payloadcms/email-nodemailer'
import { ProductWatches } from '@/collections/ProductWatches'
import { ChatThreads } from '@/collections/ChatThreads'
import { ReviewPhotos } from '@/collections/ReviewPhotos'
import { GiftCards } from '@/collections/GiftCards'
import { Suppliers } from '@/collections/Suppliers'
import { ChangeLog } from '@/collections/ChangeLog'
import { BonusEntries } from '@/collections/BonusEntries'
import { optimizeDb } from '@/lib/db/optimize.server'
import { DEMO_CARD, guestMode } from '@/lib/guest'
import { sealDb } from '@/lib/guest.server'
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
      // «Гостьовий режим» on the read-only guest copy (lib/guest); nothing on a normal shop
      header: ['@/components/admin/GuestBar#GuestBar'],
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
        // The sign-in page with the second step (a code from the app) for those who turned it on
        login: { Component: '@/components/admin/StaffLogin#StaffLogin' },
        // «Головна»: what needs attention, numbers, latest orders (instead of Payload's collection cards)
        dashboard: { Component: '@/components/admin/Dashboard#Dashboard' },
        settings: {
          Component: '@/components/admin/Settings#Settings',
          path: '/settings',
          meta: { title: 'Налаштування' },
        },
        // «Налаштування → Додатки»: the owner switches the shop's apps (features/catalog)
        apps: {
          Component: '@/components/admin/Apps#Apps',
          path: '/apps',
          meta: { title: 'Додатки' },
        },
        theme: {
          Component: '@/components/admin/ThemeEditor#ThemeEditor',
          path: '/theme',
          meta: { title: 'Вигляд сайту' },
        },
        customers: {
          Component: '@/components/admin/Customers#Customers',
          path: '/customers',
          meta: { title: 'Клієнти' },
        },
        recovery: {
          Component: '@/components/admin/Recovery#Recovery',
          path: '/recovery',
          meta: { title: 'Незавершені замовлення' },
        },
        subscriptions: {
          Component: '@/components/admin/Subscriptions#Subscriptions',
          path: '/subscriptions',
          meta: { title: 'Підписки' },
        },
        newOrder: {
          Component: '@/components/admin/NewOrder#NewOrder',
          path: '/orders/new',
          meta: { title: 'Нове замовлення' },
        },
        analytics: {
          Component: '@/components/admin/Analytics#Analytics',
          path: '/analytics',
          meta: { title: 'Аналітика' },
        },
        // «Довідка»: docs/ADMIN-GUIDE.md as a page
        help: {
          Component: '@/components/admin/Help#Help',
          path: '/help',
          meta: { title: 'Довідка' },
        },
        catalog: {
          Component: '@/components/admin/CategoryTree#CategoryTree',
          path: '/catalog',
          meta: { title: 'Каталог' },
        },
        // «Зауваження» of testers and the team on the storefront pages (collections/Remarks)
        remarks: {
          Component: '@/components/admin/Remarks#RemarksView',
          path: '/remarks',
          meta: { title: 'Зауваження' },
        },
        // «Навчання помічника»: the chat assistant's knowledge base and a test box (collections/ChatKnowledge)
        assistant: {
          Component: '@/components/admin/Assistant#AssistantView',
          path: '/assistant',
          meta: { title: 'Навчання помічника' },
        },
        // «План блогу»: topics, the queue and Claude's drafts (collections/BlogTopics, lib/blog/plan.server)
        blogPlan: {
          Component: '@/components/admin/BlogPlan#BlogPlanView',
          path: '/blog-plan',
          meta: { title: 'План блогу' },
        },
      },
    },
    user: Users.slug,
    // Dates in lists and document headers: «5 грудня 2026, 15:21» (date-fns format)
    dateFormat: 'd MMMM yyyy, HH:mm',
    // No picture for shared admin links: Payload draws one per page at /api/og and fails (120 errors a day in the live log)
    meta: {
      titleSuffix: '· Адмінка магазину',
      defaultOGImageType: 'off',
      icons: [{ rel: 'icon', type: 'image/svg+xml', url: '/admin-icon.svg' }],
      // What a messenger or LinkedIn shows for the demo's link (every address of it leads to the sign-in page)
      openGraph: guestMode()
        ? DEMO_CARD
        : {
            title: 'Адмінка магазину',
            description: 'Вхід для працівників магазину',
            siteName: process.env.SITE_NAME || 'Магазин',
          },
    },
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
    SpeedStats,
    Reviews,
    ReviewPhotos,
    SharedContent,
    ProductWatches,
    GiftCards,
    BonusEntries,
    ChatThreads,
    ChatKnowledge,
    BlogTopics,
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
    BlogPlan,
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
    // The guest copy (lib/guest) is closed for writing instead
    if (guestMode()) await sealDb(payload)
    else void optimizeDb(payload)
  },
  // Nightly clean-up (lib/retention.server): carts, unfinished checkouts, chats, form submissions and daily product
  // stats past their time. Scheduled at 03:30 server time, run by the in-process runner (a long-running Next server
  // on the VPS); JOBS_OFF=1 turns the runner off (e.g. the smoke-test server). `pnpm prune` runs it by hand.
  jobs: {
    // /api/payload-jobs/run by hand: the owner only (the built-in autoRun doesn't go through it)
    access: { run: ({ req }) => can(req.user, 'owner') },
    tasks: jobTasks,
    // None on the guest copy: even looking at the schedule writes, and its journal filled with refusals
    autoRun: guestMode()
      ? []
      : [
          { cron: '*/15 * * * *', queue: 'nightly' },
          // «Розклад публікації» of blog posts: Payload puts those into its default queue
          { cron: '*/5 * * * *', queue: 'default', disableScheduling: true },
        ],
    shouldAutoRun: () => process.env.JOBS_OFF !== '1' && !guestMode(),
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
        error: {
          // «Наступне поле невірне: Відсоток» read as an accusation; the field's own message says what to write
          followingFieldsInvalid_one: 'Заповніть поле:',
          followingFieldsInvalid_other: 'Заповніть поля',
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
  // The shop's pages use the Local API and REST; an open GraphQL would let one request try many passwords
  graphQL: { disable: true, disablePlaygroundInProduction: true },
  plugins: [...plugins, features, adminLayout, tidyColumns, saveBar, guestAdmin],
  secret: process.env.PAYLOAD_SECRET || '',
  typescript: {
    // Scripts (PAYLOAD_PUSH=false) may run for another client, whose filter values differ: they never rewrite the types
    autoGenerate: process.env.PAYLOAD_PUSH !== 'false',
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  // Sharp is now an optional dependency -
  // if you want to resize images, crop, set focal point, etc.
  // make sure to install it and pass it to the config.
  // sharp,
}).then(folderFieldsInUkrainian)
