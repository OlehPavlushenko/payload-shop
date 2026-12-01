// Discounts collection: promo codes (percentage, fixed amount or free shipping) with a minimum subtotal,
// dates, a usage limit and «once per customer». Admins manage them; shoppers can't list them — they only
// check a code through POST /api/discounts/validate ({ code, subtotal } → DiscountResult from src/lib/discount).
// The checkout (step 4) re-validates and counts usage. Imported from Shopify (pnpm shopify:import).
import { amountField } from '@payloadcms/plugin-ecommerce'
import type { CollectionConfig, Endpoint } from 'payload'

import { adminOnly } from '@/access/adminOnly'
import { currenciesConfig, UAH } from '@/lib/currency'
import { applyDiscount, normalizeCode, type DiscountResult } from '@/lib/discount'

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

    const { docs } = await req.payload.find({
      collection: 'discounts',
      where: { code: { equals: code } },
      limit: 1,
      overrideAccess: true,
      depth: 0,
    })
    const d = docs[0]
    const now = Date.now()
    const notFound: DiscountResult = { valid: false, code, message: 'Такого промокоду немає або він уже не діє.' }
    if (
      !d ||
      !d.active ||
      (d.startsAt && Date.parse(d.startsAt) > now) ||
      (d.endsAt && Date.parse(d.endsAt) < now) ||
      (d.usageLimit && (d.timesUsed ?? 0) >= d.usageLimit)
    ) {
      return Response.json(notFound)
    }
    return Response.json(
      applyDiscount(
        { code: d.code, title: d.title, type: d.type, percent: d.percent, amount: d.amount, minSubtotal: d.minSubtotal },
        subtotal,
      ),
    )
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
    { name: 'active', type: 'checkbox', label: 'Активна', defaultValue: true, admin: { position: 'sidebar' } },
  ],
}
