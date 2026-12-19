// The orders list's tabs, search and filters as Payload queries, shared by the admin list (components/admin/OrdersList)
// and its Excel export (GET /api/orders/export.csv): tabs by stage (Усі, Нові, Підтверджені, Відправлені, Отримані,
// Скасовані, Не оплачені, Без ТТН; the Dashboard's tasks open «extra» tabs too — Оплата не пройшла, Чекають переказу,
// Зібрати й відправити; «Без ТТН» and «Зібрати» hold only orders that may go out now — paid or cash) — shown in the
// row only while open, and count from the same conditions), a search by order number, name, email, ТТН, city or phone
// (any form: 0671234567, +380…) and the filters «Доставка», «Оплата», «Звідки», «Період» (?carrier= / ?pay= /
// ?channel= / ?period=, only known values). Plain TypeScript (Payload's Where type; lib/checkout/options,
// lib/attribution, lib/dates).
import type { Where } from 'payload'

import { CHANNELS } from '@/lib/attribution'
import { CARRIERS, PAYMENTS } from '@/lib/checkout/options'
import { kyivDay, kyivMidnight } from '@/lib/dates'

const live: Where = { status: { not_in: ['cancelled', 'refunded'] } }

// May go out now: paid, or cash on delivery without a pending prepayment (lib/checkout/stageRules: no ТТН before the money)
const shippable: Where = { paymentStatus: { in: ['paid', 'cod'] } }

const noWaybill: Where = {
  or: [{ 'delivery.waybill': { exists: false } }, { 'delivery.waybill': { equals: '' } }],
}

export type OrderTab = { key: string; label: string; where: Where | null; extra?: boolean }

export const ORDER_TABS: OrderTab[] = [
  { key: 'all', label: 'Усі', where: null },
  { key: 'new', label: 'Нові', where: { status: { equals: 'processing' } } },
  { key: 'confirmed', label: 'Підтверджені', where: { status: { equals: 'confirmed' } } },
  { key: 'shipped', label: 'Відправлені', where: { status: { equals: 'shipped' } } },
  { key: 'completed', label: 'Отримані', where: { status: { equals: 'completed' } } },
  { key: 'cancelled', label: 'Скасовані', where: { status: { in: ['cancelled', 'refunded'] } } },
  {
    key: 'unpaid',
    label: 'Не оплачені',
    where: { and: [live, { paymentStatus: { in: ['pending', 'failed'] } }] },
  },
  {
    key: 'nottn',
    label: 'Без ТТН',
    where: { and: [{ status: { in: ['processing', 'confirmed'] } }, noWaybill, shippable] },
  },
  // Opened from the Dashboard's «Потребує уваги»
  {
    key: 'failed',
    label: 'Оплата не пройшла',
    extra: true,
    where: { and: [live, { paymentStatus: { equals: 'failed' } }] },
  },
  {
    key: 'bank',
    label: 'Чекають переказу',
    extra: true,
    where: {
      and: [live, { 'payment.type': { equals: 'bank' } }, { paymentStatus: { equals: 'pending' } }],
    },
  },
  {
    key: 'ship',
    label: 'Зібрати й відправити',
    extra: true,
    where: { and: [{ status: { equals: 'confirmed' } }, noWaybill, shippable] },
  },
]

export const tabWhere = (key: string): Where => findTab(key).where ?? {}

export const findTab = (key?: string | null) =>
  ORDER_TABS.find((t) => t.key === key) ?? ORDER_TABS[0]

/** The search box as a Payload condition (null = no search). */
export function orderSearch(q: string): Where | null {
  if (!q) return null
  const digits = q.replace(/\D/g, '')
  return {
    or: [
      ...(/^\d{1,7}$/.test(q) ? [{ orderNumber: { equals: Number(q) } }] : []),
      { 'contact.fullName': { like: q } },
      { customerEmail: { like: q } },
      { 'delivery.waybill': { like: q } },
      { 'delivery.city': { like: q } },
      // Phones are kept as «+380 67 123 45 67»: the last 7 digits as «123 45 67»
      ...(digits.length >= 4
        ? [
            {
              'contact.phone': {
                like: digits
                  .slice(-7)
                  .replace(/(\d{3})(\d{2})(\d{2})$/, '$1 $2 $3')
                  .trim(),
              },
            },
          ]
        : []),
    ],
  }
}

export type FilterChoice = { value: string; label: string }
export type OrderFilterKey = 'carrier' | 'pay' | 'channel' | 'period'
export type OrderFilters = Partial<Record<OrderFilterKey, string>>

const choices = (o: Record<string, string | { label: string }>): FilterChoice[] =>
  Object.entries(o).map(([value, v]) => ({ value, label: typeof v === 'string' ? v : v.label }))

const PERIODS: FilterChoice[] = [
  { value: 'today', label: 'Сьогодні' },
  { value: '7d', label: '7 днів' },
  { value: '30d', label: '30 днів' },
]

/** The filters row: its label, the «any» option and the choices (also the whitelist of ?key= values). */
export const ORDER_FILTERS: {
  key: OrderFilterKey
  label: string
  all: string
  choices: FilterChoice[]
}[] = [
  { key: 'carrier', label: 'Доставка', all: 'Будь-яка', choices: choices(CARRIERS) },
  { key: 'pay', label: 'Оплата', all: 'Будь-яка', choices: choices(PAYMENTS) },
  { key: 'channel', label: 'Звідки', all: 'Звідусіль', choices: choices(CHANNELS) },
  { key: 'period', label: 'Період', all: 'Увесь час', choices: PERIODS },
]

/** The filters from the address (a value the row doesn't offer is dropped). */
export function readOrderFilters(get: (key: string) => string | null | undefined): OrderFilters {
  const out: OrderFilters = {}
  for (const f of ORDER_FILTERS) {
    const v = get(f.key)
    if (v && f.choices.some((c) => c.value === v)) out[f.key] = v
  }
  return out
}

/** Since when a «Період» counts: midnight in Kyiv today, or 6 / 29 days before it. */
export function periodStart(period: string, now = Date.now()): Date | null {
  const back = period === 'today' ? 0 : period === '7d' ? 6 : period === '30d' ? 29 : null
  if (back === null) return null
  // Calendar days back from today's date (not 24-hour steps: a week over a clock change would gain or lose a day)
  const [y, m, d] = kyivDay(now).split('-').map(Number)
  return kyivMidnight(new Date(Date.UTC(y, m - 1, d - back)).toISOString().slice(0, 10))
}

/** The filters as one Payload condition (null = none chosen). */
export function filterWhere(f: OrderFilters, now = Date.now()): Where | null {
  const parts: Where[] = []
  if (f.carrier) parts.push({ 'delivery.carrier': { equals: f.carrier } })
  if (f.pay) parts.push({ 'payment.type': { equals: f.pay } })
  // An order without a channel came straight to the site (OrdersList shows it as «Прямий захід»)
  if (f.channel)
    parts.push(
      f.channel === 'direct'
        ? {
            or: [
              { 'source.channel': { equals: 'direct' } },
              { 'source.channel': { exists: false } },
            ],
          }
        : { 'source.channel': { equals: f.channel } },
    )
  const since = f.period ? periodStart(f.period, now) : null
  if (since) parts.push({ createdAt: { greater_than_equal: since.toISOString() } })
  return parts.length ? { and: parts } : null
}

export const orderWhere = (
  tab: (typeof ORDER_TABS)[number],
  q: string,
  filters: OrderFilters = {},
): Where => ({
  and: [tab.where, orderSearch(q), filterWhere(filters)].filter(Boolean) as Where[],
})
