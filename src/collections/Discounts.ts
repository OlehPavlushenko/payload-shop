// Discounts collection: promo codes (percentage, fixed amount or free shipping) with a minimum subtotal,
// dates, a usage limit, «once per customer» and «only for this e-mail» (personal codes, e.g. the wheel's). Admins manage them; shoppers can't list them — they only
// check a code through POST /api/discounts/validate ({ code, subtotal } → DiscountResult from src/lib/discount).
// The checkout (lib/checkout/placeOrder) re-validates and counts usage (timesUsed). Imported from Shopify (pnpm shopify:import).
import { amountField } from '@payloadcms/plugin-ecommerce'
import type { CollectionConfig, Endpoint } from 'payload'

import { adminOnly } from '@/access/adminOnly'
import { currenciesConfig, UAH } from '@/lib/currency'
import { applyDiscount, normalizeCode, type DiscountResult } from '@/lib/discount'
import { findActiveDiscount, ruleOf } from '@/lib/discount.server'

const validate: Endpoint = {
  path: '/validate',
  method: 'post',
  handler: async (req) => {
    const body = (await req.json?.().catch(() => null)) as { code?: unknown; subtotal?: unknown } | null
    const code = typeof body?.code === 'string' ? normalizeCode(body.code) : ''
    const subtotal = typeof body?.subtotal === 'number' && body.subtotal >= 0 ? Math.round(body.subtotal) : 0
    if (!code || code.length > 40) {
      return Response.json({ valid: false, code, message: 'Введіть промокод.' } satisfies DiscountResult)
    }

    const d = await findActiveDiscount(req.payload, code)
    if (!d) {
      return Response.json({ valid: false, code, message: 'Такого промокоду немає або він уже не діє.' } satisfies DiscountResult)
    }
    return Response.json(applyDiscount(ruleOf(d), subtotal))
  },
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
    defaultColumns: ['code', 'title', 'type', 'active', 'timesUsed'],
  },
  endpoints: [validate],
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'code',
          type: 'text',
          label: 'Промокод',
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
      name: 'type',
      type: 'radio',
      label: 'Що дає',
      required: true,
      defaultValue: 'percentage',
      options: [
        { label: 'Відсоток від суми', value: 'percentage' },
        { label: 'Фіксована сума', value: 'fixed' },
        { label: 'Безкоштовна доставка', value: 'freeShipping' },
      ],
    },
    {
      name: 'percent',
      type: 'number',
      label: 'Відсоток',
      min: 1,
      max: 100,
      admin: { condition: (data) => data?.type === 'percentage' },
    },
    amountField({
      currenciesConfig,
      currency: UAH,
      overrides: {
        name: 'amount',
        label: 'Сума знижки',
        admin: { condition: (data) => data?.type === 'fixed' },
      },
    }),
    amountField({
      currenciesConfig,
      currency: UAH,
      overrides: { name: 'minSubtotal', label: 'Мінімальна сума замовлення' },
    }),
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
