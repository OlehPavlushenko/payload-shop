// The orders list's tabs and search as Payload queries, shared by the admin list (components/admin/OrdersList) and
// its Excel export (GET /api/orders/export.csv): tabs by stage (Усі, Нові, Підтверджені, Відправлені, Отримані,
// Скасовані, Не оплачені, Без ТТН; the Dashboard's tasks open «extra» tabs too — Оплата не пройшла, Чекають переказу,
// Зібрати й відправити; «Без ТТН» and «Зібрати» hold only orders that may go out now — paid or cash) — shown in the row only while open, and count from the same conditions) and a search by order number, name, email, ТТН, city or phone (any form:
// 0671234567, +380…). Plain TypeScript (Payload's Where type).
import type { Where } from 'payload'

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

export const orderWhere = (tab: (typeof ORDER_TABS)[number], q: string): Where => ({
  and: [tab.where, orderSearch(q)].filter(Boolean) as Where[],
})
