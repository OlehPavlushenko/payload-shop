// Discounts collection («Знижки», docs/DISCOUNTS.md §2): one model for promo codes and automatic discounts —
// how it switches on (a code or automatically), what it applies to (the whole order, all products, chosen products,
// categories or brands, with exclusions and «not on sale items»), what it gives (percent, a sum per item or for
// all, a fixed price, «buy X get Y», «every N-th item −P%», a gift, free shipping), the conditions (minimum
// sum / quantity of eligible goods, dates, total and per-customer limits, first order / logged-in buyers, a
// personal e-mail) and which classes it combines with (product / order / shipping) plus a priority. The engine
// (lib/discounts/engine) picks the best set for the buyer; the checkout (lib/checkout/placeOrder) re-checks
// everything and counts usage (timesUsed). For an automatic discount the code is just its internal name.
// Shoppers can't list discounts; POST /api/discounts/validate stays for old clients. Imported from Shopify.
import { revalidateTag } from 'next/cache'
import { PROMO_BADGES_TAG } from '@/lib/discounts/promoBadges.server'
import { amountField } from '@payloadcms/plugin-ecommerce'
import type { CollectionConfig, Endpoint } from 'payload'

import { adminOnly } from '@/access/adminOnly'
import { currenciesConfig, UAH } from '@/lib/currency'
import { applyDiscount, normalizeCode, type DiscountResult } from '@/lib/discount'
import { findActiveDiscount, ruleOf } from '@/lib/discount.server'
import { priceCartOnServer, type CartLineIn } from '@/lib/discounts/server'

// POST /api/discounts/validate { code, subtotal, items?, bundles? }: with the cart's items the engine prices it
// (lib/discounts/server — the same as the checkout) and «discount» is what the code and automatic discounts take
// beyond the built-in «Більше — вигідніше» / набір; without items only the old order-level kinds are answered.
const validate: Endpoint = {
  path: '/validate',
  method: 'post',
  handler: async (req) => {
    const body = (await req.json?.().catch(() => null)) as { code?: unknown; subtotal?: unknown; items?: unknown; bundles?: unknown } | null
    const code = typeof body?.code === 'string' ? normalizeCode(body.code) : ''
    const subtotal = typeof body?.subtotal === 'number' && body.subtotal >= 0 ? Math.round(body.subtotal) : 0
    if (!code || code.length > 40) {
      return Response.json({ valid: false, code, message: 'Введіть промокод.' } satisfies DiscountResult)
    }
    const items = cartItems(body?.items)
    if (items.length) {
      const priced = await priceCartOnServer(req.payload, { items, code, bundles: body?.bundles })
      if (!priced.code || (!priced.code.ok && !priced.code.info)) {
        return Response.json({ valid: false, code, message: priced.code?.message ?? 'Такого промокоду немає. Перевірте написання.' } satisfies DiscountResult)
      }
      const r = priced.result
      const own = r.applied.filter((x) => !x.builtin)
      const hit = r.applied.find((x) => x.code === code)
      return Response.json({
        valid: true,
        code,
        title: hit?.title ?? code,
        type: 'percentage',
        discount: own.reduce((s, x) => s + x.amount, 0),
        freeShipping: own.some((x) => x.freeShipping),
        label: hit ? `−${(hit.amount / 100).toLocaleString('uk-UA')} ₴` : (priced.code.message ?? ''),
      } satisfies DiscountResult)
    }

    const d = await findActiveDiscount(req.payload, code)
    if (!d || d.trigger === 'automatic') {
      return Response.json({ valid: false, code, message: 'Такого промокоду немає або він уже не діє.' } satisfies DiscountResult)
    }
    if (d.type !== 'percentage' && d.type !== 'fixed' && d.type !== 'freeShipping') {
      return Response.json({ valid: false, code, message: 'Код діє на окремі товари — додайте їх у кошик.' } satisfies DiscountResult)
    }
    return Response.json(applyDiscount({ ...ruleOf(d), type: d.type }, subtotal))
  },
}

/** The cart lines from a request body (product, variant, quantity), at most 50. */
function cartItems(raw: unknown): CartLineIn[] {
  if (!Array.isArray(raw)) return []
  return raw
    .slice(0, 50)
    .map((x) => x as { product?: unknown; variant?: unknown; quantity?: unknown })
    .filter((x) => Number.isInteger(x.product) && Number.isInteger(x.quantity) && (x.quantity as number) > 0)
    .map((x) => ({ product: x.product as number, variant: Number.isInteger(x.variant) ? (x.variant as number) : null, quantity: Math.min(99, x.quantity as number) }))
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
    create: adminOnly,
    delete: adminOnly,
    read: adminOnly,
    update: adminOnly,
  },
  admin: {
    group: 'Магазин',
    useAsTitle: 'code',
    defaultColumns: ['code', 'title', 'trigger', 'type', 'active', 'timesUsed'],
  },
  endpoints: [validate],
  hooks: {
    // The storefront's promo badges (lib/discounts/promoBadges.server) follow the change; outside Next: skipped
    afterChange: [dropBadges],
    afterDelete: [dropBadges],
  },
  fields: [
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
          admin: { width: '40%', description: 'Великими літерами, без пробілів.' },
          hooks: { beforeValidate: [({ value }) => (typeof value === 'string' ? normalizeCode(value) : value)] },
        },
        { name: 'title', type: 'text', label: 'Назва (для себе)', admin: { width: '60%' } },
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
      admin: { layout: 'horizontal', description: 'Автоматична знижка діє сама; її «промокод» — лише внутрішня назва.' },
    },
    {
      name: 'appliesTo',
      type: 'select',
      label: 'На що діє',
      defaultValue: 'order',
      options: [
        { label: 'Усе замовлення', value: 'order' },
        { label: 'Усі товари (знижка на товари)', value: 'all' },
        { label: 'Вибрані товари', value: 'products' },
        { label: 'Категорії або бренди', value: 'categories' },
      ],
      admin: { condition: (data) => !['freeShipping', 'gift'].includes(data?.type) },
    },
    {
      name: 'products',
      type: 'relationship',
      relationTo: 'products',
      hasMany: true,
      label: 'Товари',
      admin: { condition: (data) => data?.appliesTo === 'products' && !['freeShipping', 'gift'].includes(data?.type) },
    },
    {
      name: 'categories',
      type: 'relationship',
      relationTo: 'categories',
      hasMany: true,
      label: 'Категорії або бренди',
      admin: {
        condition: (data) => data?.appliesTo === 'categories' && !['freeShipping', 'gift'].includes(data?.type),
        description: 'Діє і на підкатегорії.',
      },
    },
    {
      type: 'row',
      admin: { condition: (data) => data?.appliesTo !== 'order' && !['freeShipping', 'gift'].includes(data?.type) },
      fields: [
        { name: 'excludeProducts', type: 'relationship', relationTo: 'products', hasMany: true, label: 'Крім товарів', admin: { width: '50%' } },
        { name: 'excludeCategories', type: 'relationship', relationTo: 'categories', hasMany: true, label: 'Крім категорій', admin: { width: '50%' } },
      ],
    },
    {
      name: 'skipSaleItems',
      type: 'checkbox',
      label: 'Не застосовувати до товарів зі старою ціною',
      defaultValue: false,
      admin: { condition: (data) => !['freeShipping', 'gift'].includes(data?.type) },
    },
    {
      name: 'type',
      type: 'select',
      label: 'Що дає',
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
    },
    {
      name: 'percent',
      type: 'number',
      label: 'Відсоток',
      min: 1,
      max: 100,
      admin: { condition: (data) => data?.type === 'percentage' || data?.type === 'nthItem' },
    },
    {
      type: 'row',
      admin: { condition: (data) => data?.type === 'bxgy' },
      fields: [
        { name: 'buyQty', type: 'number', label: 'Купи (шт.)', defaultValue: 2, min: 1, admin: { width: '25%' } },
        { name: 'getQty', type: 'number', label: 'Отримай (шт.)', defaultValue: 1, min: 1, admin: { width: '25%' } },
        { name: 'getPercent', type: 'number', label: 'Знижка на отримані, %', defaultValue: 100, min: 1, max: 100, admin: { width: '25%' } },
        { name: 'maxUses', type: 'number', label: 'Разів на замовлення (0 — без ліміту)', defaultValue: 0, min: 0, admin: { width: '25%' } },
      ],
    },
    {
      name: 'nth',
      type: 'number',
      label: 'Кожен N-й товар',
      defaultValue: 2,
      min: 2,
      admin: { condition: (data) => data?.type === 'nthItem', description: '2 — «другий товар зі знижкою». Знижка — на найдешевші.' },
    },
    {
      type: 'row',
      admin: { condition: (data) => data?.type === 'gift' },
      fields: [
        { name: 'giftProduct', type: 'relationship', relationTo: 'products', hasMany: true, maxRows: 1, label: 'Подарунок (товар)', admin: { width: '50%' } },
        { name: 'giftVariant', type: 'relationship', relationTo: 'variants', hasMany: true, maxRows: 1, label: 'Варіант подарунка (для товару з варіантами)', admin: { width: '50%' } },
      ],
    },
    amountField({
      currenciesConfig,
      currency: UAH,
      overrides: {
        name: 'amount',
        label: 'Сума знижки',
        admin: { condition: (data) => data?.type === 'fixed' || data?.type === 'fixedPerItem' },
      },
    }),
    amountField({
      currenciesConfig,
      currency: UAH,
      overrides: { name: 'fixedPrice', label: 'Ціна за одиницю', admin: { condition: (data) => data?.type === 'fixedPrice' } },
    }),
    amountField({
      currenciesConfig,
      currency: UAH,
      overrides: {
        name: 'minSubtotal',
        label: 'Мінімальна сума',
        admin: { description: 'Для знижки на товари — сума придатних товарів до знижок; на замовлення й доставку — після знижок на товари.' },
      },
    }),
    { name: 'minQuantity', type: 'number', label: 'Мінімальна кількість придатних товарів', min: 0 },
    {
      type: 'row',
      fields: [
        { name: 'startsAt', type: 'date', label: 'Діє з', admin: { width: '50%' } },
        { name: 'endsAt', type: 'date', label: 'Діє до', admin: { width: '50%' } },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'usageLimit', type: 'number', label: 'Ліміт використань (усього)', min: 1, admin: { width: '50%' } },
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
        { name: 'perCustomerLimit', type: 'number', label: 'Разів на покупця (0 — без ліміту)', min: 0, admin: { width: '50%' } },
      ],
    },
    {
      name: 'combinesWith',
      type: 'group',
      label: 'Поєднується з',
      admin: { description: 'Дві знижки діють разом, лише якщо кожна дозволяє клас іншої. На одну одиницю товару — не більше однієї знижки на товари.' },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'product', type: 'checkbox', label: 'зі знижками на товари', defaultValue: true, admin: { width: '33%' } },
            { name: 'order', type: 'checkbox', label: 'зі знижками на замовлення', defaultValue: true, admin: { width: '33%' } },
            { name: 'shipping', type: 'checkbox', label: 'з безкоштовною доставкою', defaultValue: true, admin: { width: '34%' } },
          ],
        },
      ],
    },
    { name: 'priority', type: 'number', label: 'Пріоритет', defaultValue: 0, admin: { position: 'sidebar', description: 'Коли знижки дають однакову вигоду, діє з більшим пріоритетом.' } },
    {
      name: 'oncePerCustomer',
      type: 'checkbox',
      label: 'Один раз на покупця (за email/телефоном)',
      defaultValue: false,
    },
    {
      name: 'onlyEmail',
      type: 'email',
      label: 'Тільки для пошти',
      index: true,
      admin: { description: 'Особистий код (напр. виграш на колесі): при оформленні працює лише з цією поштою.' },
    },
    { name: 'active', type: 'checkbox', label: 'Активна', defaultValue: true, admin: { position: 'sidebar' } },
  ],
}
