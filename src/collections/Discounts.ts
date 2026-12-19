// Discounts collection («Знижки», docs/DISCOUNTS.md §2): one model for promo codes and automatic discounts —
// how it switches on (a code or automatically), what it applies to (the whole order, all products, chosen products,
// categories or brands, with exclusions and «not on sale items»), what it gives (percent, a sum per item or for
// all, a fixed price, «buy X get Y», «every N-th item −P%», a gift, free shipping), the conditions (minimum
// sum / quantity of eligible goods, dates, total and per-customer limits, first order / logged-in buyers, a
// personal e-mail) and which classes it combines with (product / order / shipping) plus a priority. The engine
// (lib/discounts/engine) picks the best set for the buyer; the checkout (lib/checkout/placeOrder) re-checks
// everything and counts usage (timesUsed). For an automatic discount the code is just its internal name.
// Shoppers can't list discounts; the storefront prices carts through /next/cart/price. Imported from Shopify.
// Admin (docs/DISCOUNTS.md §6): a template first (Знижка на товари / на замовлення / Купи X — отримай Y / Другий
// товар −P% / Подарунок / Безкоштовна доставка — a virtual field read from «Що дає» and «На що діє», and on save it
// sets them; components/admin/Discounts/TemplatePicker), then only that template's fields; the live summary in the
// sidebar (Summary); tabs «Коди» (one-off codes generator + CSV, CodesPanel), «Перевірка» (warnings and «Перевірити на
// кошику», CheckPanel) and «Результати» (uses, revenue, cost, average order, new buyers; StatsPanel and the list's
// StatsCell) through lib/discounts/adminEndpoints. Changes are kept as versions («Журнал змін»).
// Admin pass 2026-12-14: «Де використовується» (the wheel, popup, quiz, reorder, photo reward — lib/discounts/usedBy.server,
// components/admin/Discounts/UsedBy), the wheel's personal one-off copies apart («Персональні коди з колеса» tab; the
// main list hides them by baseFilter), plain hints, «Один раз на покупця» folded into «Разів на покупця».
import { revalidateTag } from '@/lib/revalidate'
import { PROMO_BADGES_TAG } from '@/lib/discounts/promoBadges.server'
import { amountField } from '@payloadcms/plugin-ecommerce'
import { ValidationError, type CollectionConfig, type PayloadRequest } from 'payload'

import { allow } from '@/access/roles'
import { normalizeCode } from '@/lib/discount'
import { currenciesConfig, UAH } from '@/lib/currency'
import { discountAdminEndpoints } from '@/lib/discounts/adminEndpoints'
import { discountUsedBy } from '@/lib/discounts/usedBy.server'
import { discountHistory } from '@/lib/catalogHistory.server'
import { refreshAllProductPages } from '@/lib/productPages.server'

type Template = 'products' | 'order' | 'bxgy' | 'nth' | 'gift' | 'shipping'
type Data = Record<string, unknown> | undefined

/** The template a discount belongs to: chosen in the form, else read from what it gives and applies to. */
function templateOf(data: Data): Template {
  const t = data?.template as Template | undefined
  if (t) return t
  switch (data?.type) {
    case 'bxgy':
      return 'bxgy'
    case 'nthItem':
      return 'nth'
    case 'gift':
      return 'gift'
    case 'freeShipping':
      return 'shipping'
    case 'fixedPerItem':
    case 'fixedPrice':
      return 'products'
    default:
      return (data?.appliesTo ?? 'order') === 'order' ? 'order' : 'products'
  }
}
const is =
  (...ts: Template[]) =>
  (data: Data) =>
    ts.includes(templateOf(data))
const BENEFITS: Record<Template, string[]> = {
  products: ['percentage', 'fixedPerItem', 'fixedPrice'],
  order: ['percentage', 'fixed'],
  bxgy: ['bxgy'],
  nth: ['nthItem'],
  gift: ['gift'],
  shipping: ['freeShipping'],
}
const SCOPED: Template[] = ['products', 'bxgy', 'nth']

/** On save: a discount must say how much it gives and what it applies to (an empty one saved as «Активна» before). */
function checkFilled({ data, req }: { data?: Data; req: PayloadRequest }) {
  if (!data) return data
  const t = templateOf(data)
  const errors: { path: string; message: string; label: string }[] = []
  const empty = (v: unknown) =>
    Array.isArray(v) ? v.length === 0 : v === null || v === undefined || v === '' || v === 0
  const type = data.type
  if ((t === 'products' || t === 'order') && type === 'percentage' && empty(data.percent))
    errors.push({ path: 'percent', label: 'Відсоток', message: 'Вкажіть відсоток знижки' })
  if (t === 'nth' && empty(data.percent))
    errors.push({ path: 'percent', label: 'Відсоток', message: 'Вкажіть відсоток знижки' })
  if (
    (t === 'products' || t === 'order') &&
    (type === 'fixed' || type === 'fixedPerItem') &&
    empty(data.amount)
  )
    errors.push({ path: 'amount', label: 'Сума', message: 'Вкажіть суму знижки' })
  if (t === 'products' && type === 'fixedPrice' && empty(data.fixedPrice))
    errors.push({
      path: 'fixedPrice',
      label: 'Ціна за одиницю',
      message: 'Вкажіть ціну за одиницю',
    })
  if (SCOPED.includes(t) && data.appliesTo === 'products' && empty(data.products))
    errors.push({ path: 'products', label: 'Товари', message: 'Оберіть товари, на які діє знижка' })
  if (SCOPED.includes(t) && data.appliesTo === 'categories' && empty(data.categories))
    errors.push({ path: 'categories', label: 'Категорії', message: 'Оберіть категорії або бренди' })
  if (t === 'gift' && empty(data.giftProduct))
    errors.push({ path: 'giftProduct', label: 'Подарунок', message: 'Оберіть товар-подарунок' })
  if (errors.length) throw new ValidationError({ collection: 'discounts', errors }, req.t)
  return data
}

/** On save: what it gives and applies to follow the template (a product template never applies to «the order»). */
function followTemplate({ data }: { data?: Data }) {
  if (!data) return data
  const t = templateOf(data)
  const allowed = BENEFITS[t]
  if (!allowed.includes(String(data.type))) data.type = allowed[0]
  if (SCOPED.includes(t)) {
    if (!data.appliesTo || data.appliesTo === 'order') data.appliesTo = 'all'
  } else data.appliesTo = 'order'
  delete data.template
  return data
}

function dropBadges({ req }: { req: { context: Record<string, unknown> } }) {
  if (req.context.disableRevalidate) return
  try {
    revalidateTag(PROMO_BADGES_TAG, { expire: 0 })
  } catch {
    // a script: no Next cache here
  }
}

export const Discounts: CollectionConfig = {
  slug: 'discounts',
  labels: { singular: 'Знижка', plural: 'Знижки' },
  access: {
    create: allow('content'),
    delete: allow('content'),
    read: allow('content'),
    update: allow('content'),
  },
  admin: {
    group: 'Магазин',
    useAsTitle: 'code',
    defaultColumns: [
      'code',
      'title',
      'usedBy',
      'trigger',
      'type',
      'active',
      'timesUsed',
      'results',
    ],
    // The wheel's personal codes (one per spin, onlyEmail set) stay out of the main list unless asked for (ListTabs)
    baseFilter: ({ req }) => {
      const asked = `${req.searchParams?.toString() ?? ''} ${JSON.stringify(req.query ?? {})}`
      return asked.includes('onlyEmail') ? null : { onlyEmail: { exists: false } }
    },
    // «Історія»: what changed in words (lib/changeLog.server)
    components: {
      beforeListTable: ['@/components/admin/Discounts/UsedBy#ListTabs'],
      views: {
        edit: {
          history: {
            Component: '@/components/admin/ChangeHistory#ChangeHistory',
            path: '/history',
            tab: { label: 'Історія', href: '/history', order: 250 },
          },
        },
      },
    },
  },
  // «Журнал змін»: who changed what and when
  versions: { maxPerDoc: 30 },
  endpoints: [discountUsedBy, ...discountAdminEndpoints],
  hooks: {
    beforeValidate: [followTemplate, checkFilled],
    beforeChange: [discountHistory.beforeChange],
    // The storefront's promo badges (lib/discounts/promoBadges.server) follow the change; outside Next: skipped
    afterChange: [dropBadges, discountHistory.afterChange, refreshAllProductPages],
    afterDelete: [dropBadges, refreshAllProductPages],
  },
  fields: [
    // Sidebar: the live summary, priority, on/off
    {
      name: 'summary',
      type: 'ui',
      admin: {
        position: 'sidebar',
        components: { Field: '@/components/admin/Discounts/Summary#Summary' },
      },
    },
    {
      name: 'usedBy',
      type: 'ui',
      label: 'Де використовується',
      admin: {
        position: 'sidebar',
        components: {
          Field: '@/components/admin/Discounts/UsedBy#UsedByNote',
          Cell: '@/components/admin/Discounts/UsedBy#UsedByCell',
        },
      },
    },
    {
      name: 'priority',
      type: 'number',
      label: 'Що діє першим',
      defaultValue: 0,
      admin: {
        position: 'sidebar',
        description:
          'Рідко потрібно. Коли дві знижки дають покупцю однакову вигоду, спрацює та, де число більше.',
      },
    },
    {
      name: 'active',
      type: 'checkbox',
      label: 'Активна',
      defaultValue: true,
      admin: { position: 'sidebar' },
    },
    // The list's «Результати» column
    {
      name: 'results',
      type: 'ui',
      label: 'Результати',
      admin: {
        components: {
          Cell: '@/components/admin/Discounts/StatsCell#StatsCell',
          Field: '@/components/admin/Discounts/Empty#Empty',
        },
      },
    },
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Знижка',
          fields: [
            {
              name: 'template',
              type: 'radio',
              label: 'Шаблон',
              virtual: true,
              options: [
                { label: 'Знижка на товари', value: 'products' },
                { label: 'Знижка на замовлення', value: 'order' },
                { label: 'Купи X — отримай Y', value: 'bxgy' },
                { label: 'Другий товар −P%', value: 'nth' },
                { label: 'Подарунок', value: 'gift' },
                { label: 'Безкоштовна доставка', value: 'shipping' },
              ],
              hooks: {
                afterRead: [
                  ({ siblingData }) => templateOf({ ...siblingData, template: undefined }),
                ],
              },
              admin: {
                components: { Field: '@/components/admin/Discounts/TemplatePicker#TemplatePicker' },
              },
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'code',
                  type: 'text',
                  label: 'Промокод / назва',
                  required: true,
                  unique: true,
                  index: true,
                  admin: {
                    width: '40%',
                    description:
                      'Великими літерами, без пробілів. Для автоматичної — внутрішня назва.',
                  },
                  hooks: {
                    beforeValidate: [
                      ({ value }) => (typeof value === 'string' ? normalizeCode(value) : value),
                    ],
                  },
                },
                {
                  name: 'title',
                  type: 'text',
                  label: 'Назва для покупця',
                  admin: {
                    width: '60%',
                    description: 'Видно в кошику й на товарі: «−10% на Biox».',
                  },
                },
              ],
            },
            {
              name: 'trigger',
              type: 'radio',
              label: 'Як вмикається',
              defaultValue: 'code',
              options: [
                { label: 'Промокодом', value: 'code' },
                { label: 'Автоматично (без коду)', value: 'automatic' },
              ],
              admin: { layout: 'horizontal' },
            },
            {
              name: 'appliesTo',
              type: 'select',
              label: 'На що діє',
              defaultValue: 'order',
              options: [
                { label: 'Усе замовлення', value: 'order' },
                { label: 'Усі товари', value: 'all' },
                { label: 'Вибрані товари', value: 'products' },
                { label: 'Категорії або бренди', value: 'categories' },
              ],
              filterOptions: ({ options }) =>
                options.filter((o) => (typeof o === 'string' ? o : o.value) !== 'order'),
              admin: { condition: is(...SCOPED) },
            },
            {
              name: 'products',
              type: 'relationship',
              relationTo: 'products',
              hasMany: true,
              label: 'Товари',
              admin: { condition: (data) => is(...SCOPED)(data) && data?.appliesTo === 'products' },
            },
            {
              name: 'categories',
              type: 'relationship',
              relationTo: 'categories',
              hasMany: true,
              label: 'Категорії або бренди',
              admin: {
                condition: (data) => is(...SCOPED)(data) && data?.appliesTo === 'categories',
                description: 'Діє і на підкатегорії.',
              },
            },
            {
              type: 'row',
              admin: { condition: is(...SCOPED) },
              fields: [
                {
                  name: 'excludeProducts',
                  type: 'relationship',
                  relationTo: 'products',
                  hasMany: true,
                  label: 'Крім товарів',
                  admin: { width: '50%' },
                },
                {
                  name: 'excludeCategories',
                  type: 'relationship',
                  relationTo: 'categories',
                  hasMany: true,
                  label: 'Крім категорій',
                  admin: { width: '50%' },
                },
              ],
            },
            {
              name: 'skipSaleItems',
              type: 'checkbox',
              label: 'Не застосовувати до товарів зі старою ціною',
              defaultValue: false,
              admin: { condition: is(...SCOPED) },
            },
            {
              name: 'type',
              type: 'select',
              label: 'Як рахувати знижку',
              required: true,
              defaultValue: 'percentage',
              options: [
                { label: 'Відсоток', value: 'percentage' },
                { label: 'Фіксована сума на все', value: 'fixed' },
                { label: 'Сума за кожну одиницю', value: 'fixedPerItem' },
                { label: 'Фіксована ціна за одиницю', value: 'fixedPrice' },
                { label: 'Купи X — отримай Y', value: 'bxgy' },
                { label: 'Кожен N-й товар −P%', value: 'nthItem' },
                { label: 'Подарунок', value: 'gift' },
                { label: 'Безкоштовна доставка', value: 'freeShipping' },
              ],
              // Only what the template offers
              filterOptions: ({ data, options }) =>
                options.filter((o) =>
                  BENEFITS[templateOf(data)].includes(typeof o === 'string' ? o : o.value),
                ),
              admin: { condition: is('products', 'order') },
            },
            {
              name: 'percent',
              type: 'number',
              label: 'Відсоток',
              min: 1,
              max: 100,
              admin: {
                condition: (data) =>
                  (is('products', 'order')(data) && data?.type === 'percentage') || is('nth')(data),
              },
            },
            {
              type: 'row',
              admin: { condition: is('bxgy') },
              fields: [
                {
                  name: 'buyQty',
                  type: 'number',
                  label: 'Купи (шт.)',
                  defaultValue: 2,
                  min: 1,
                  admin: { width: '25%' },
                },
                {
                  name: 'getQty',
                  type: 'number',
                  label: 'Отримай (шт.)',
                  defaultValue: 1,
                  min: 1,
                  admin: { width: '25%' },
                },
                {
                  name: 'getPercent',
                  type: 'number',
                  label: 'Знижка на отримані, %',
                  defaultValue: 100,
                  min: 1,
                  max: 100,
                  admin: { width: '25%' },
                },
                {
                  name: 'maxUses',
                  type: 'number',
                  label: 'Разів на замовлення (0 — без ліміту)',
                  defaultValue: 0,
                  min: 0,
                  admin: { width: '25%' },
                },
              ],
            },
            {
              name: 'nth',
              type: 'number',
              label: 'Кожен N-й товар',
              defaultValue: 2,
              min: 2,
              admin: {
                condition: is('nth'),
                description: '2 — «другий товар зі знижкою». Знижка — на найдешевші.',
              },
            },
            {
              type: 'row',
              admin: { condition: is('gift') },
              fields: [
                {
                  name: 'giftProduct',
                  type: 'relationship',
                  relationTo: 'products',
                  hasMany: true,
                  maxRows: 1,
                  label: 'Подарунок (товар)',
                  admin: { width: '50%' },
                },
                {
                  name: 'giftVariant',
                  type: 'relationship',
                  relationTo: 'variants',
                  hasMany: true,
                  maxRows: 1,
                  label: 'Варіант подарунка (для товару з варіантами)',
                  admin: { width: '50%' },
                },
              ],
            },
            amountField({
              currenciesConfig,
              currency: UAH,
              overrides: {
                name: 'amount',
                label: 'Сума знижки',
                admin: {
                  condition: (data) =>
                    is('products', 'order')(data) &&
                    (data?.type === 'fixed' || data?.type === 'fixedPerItem'),
                },
              },
            }),
            amountField({
              currenciesConfig,
              currency: UAH,
              overrides: {
                name: 'fixedPrice',
                label: 'Ціна за одиницю',
                admin: { condition: (data) => is('products')(data) && data?.type === 'fixedPrice' },
              },
            }),
            amountField({
              currenciesConfig,
              currency: UAH,
              overrides: {
                name: 'minSubtotal',
                label: 'Мінімальна сума',
                admin: {
                  description:
                    'Знижка спрацює, коли в кошику товарів, на які вона діє, на цю суму або більше. Для знижки на замовлення й доставку — вже з урахуванням інших знижок.',
                },
              },
            }),
            {
              name: 'minQuantity',
              type: 'number',
              label: 'Мінімальна кількість придатних товарів',
              min: 0,
              admin: { condition: is(...SCOPED) },
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'startsAt',
                  type: 'date',
                  label: 'Діє з',
                  admin: { width: '50%', date: { pickerAppearance: 'dayAndTime' } },
                },
                {
                  name: 'endsAt',
                  type: 'date',
                  label: 'Діє до',
                  admin: { width: '50%', date: { pickerAppearance: 'dayAndTime' } },
                },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'usageLimit',
                  type: 'number',
                  label: 'Ліміт використань (усього)',
                  min: 1,
                  admin: { width: '50%' },
                },
                {
                  name: 'timesUsed',
                  type: 'number',
                  label: 'Використано',
                  defaultValue: 0,
                  admin: { width: '50%', readOnly: true },
                },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'eligibility',
                  type: 'select',
                  label: 'Хто може скористатися',
                  defaultValue: 'all',
                  options: [
                    { label: 'Усі', value: 'all' },
                    { label: 'Лише перше замовлення', value: 'firstOrder' },
                    { label: 'Зареєстровані покупці', value: 'loggedIn' },
                  ],
                  admin: { width: '50%' },
                },
                {
                  name: 'perCustomerLimit',
                  type: 'number',
                  label: 'Разів на покупця',
                  min: 0,
                  admin: {
                    width: '50%',
                    description:
                      '1 — один раз (за email або телефоном). Порожньо або 0 — без обмеження.',
                  },
                },
              ],
            },
            {
              name: 'combinesWith',
              type: 'group',
              label: 'Поєднується з',
              admin: {
                description:
                  'Дві знижки діють разом, лише якщо кожна дозволяє клас іншої. На одну одиницю товару — не більше однієї знижки на товари. Знижки на товари — це й «Підписка», «Більше — вигідніше» та набори: зніміть «зі знижками на товари», щоб промокод не додавався до них.',
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'product',
                      type: 'checkbox',
                      label: 'зі знижками на товари',
                      defaultValue: true,
                      admin: { width: '33%' },
                    },
                    {
                      name: 'order',
                      type: 'checkbox',
                      label: 'зі знижками на замовлення',
                      defaultValue: true,
                      admin: { width: '33%' },
                    },
                    {
                      name: 'shipping',
                      type: 'checkbox',
                      label: 'з безкоштовною доставкою',
                      defaultValue: true,
                      admin: { width: '34%' },
                    },
                  ],
                },
              ],
            },
            {
              name: 'oncePerCustomer',
              type: 'checkbox',
              label: 'Один раз на покупця (за email/телефоном)',
              defaultValue: false,
              // Folded into «Разів на покупця» = 1 (admin pass 2026-12-14); kept for the wheel's personal codes and old data
              admin: { hidden: true },
            },
            {
              name: 'onlyEmail',
              type: 'email',
              label: 'Тільки для пошти',
              index: true,
              admin: {
                condition: (data) => data?.trigger !== 'automatic',
                description:
                  'Особистий код (напр. виграш на колесі): при оформленні працює лише з цією поштою.',
              },
            },
          ],
        },
        {
          label: 'Коди',
          description: 'Унікальні одноразові коди, що ведуть до цієї знижки (розсилки, партнери).',
          fields: [
            {
              name: 'codesPanel',
              type: 'ui',
              admin: {
                components: { Field: '@/components/admin/Discounts/CodesPanel#CodesPanel' },
              },
            },
          ],
        },
        {
          label: 'Перевірка',
          description: 'Попередження й розрахунок на тестовому кошику — так, як порахує сайт.',
          fields: [
            {
              name: 'checkPanel',
              type: 'ui',
              admin: {
                components: { Field: '@/components/admin/Discounts/CheckPanel#CheckPanel' },
              },
            },
          ],
        },
        {
          label: 'Результати',
          fields: [
            {
              name: 'statsPanel',
              type: 'ui',
              admin: {
                components: { Field: '@/components/admin/Discounts/StatsPanel#StatsPanel' },
              },
            },
          ],
        },
      ],
    },
  ],
}
