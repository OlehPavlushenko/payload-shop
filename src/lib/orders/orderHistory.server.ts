// An order's «Хронологія» source, written: the change-log hooks (lib/changeLog.server trackChanges) on orders — the
// stage, the payment, the cancel reason, the ТТН, the delivery, the manager's note, the fiscal receipt and the sum,
// each change as one row (collection 'orders', docId = the order, product = null so no product history shows it).
// No row on creation (the order's own date says it). Server paths that save without req name who did it:
// staffSource(req) for the order panel and the bulk actions, the fixed SOURCES for the automatic ones.
// forgetOrderHistory: a deleted order takes its rows along (they keep the buyer's name, phone and note for a year).
import type { CollectionAfterDeleteHook, PayloadRequest } from 'payload'

import { CANCEL_REASONS, ORDER_STAGES, PAYMENT_STATUSES } from '@/lib/checkout/options'
import { type ChangeSource, trackChanges } from '@/lib/changeLog.server'

const words = (list: readonly { value: string; label: string }[]) =>
  Object.fromEntries(list.map((x) => [x.value, x.label]))

export const orderHistory = trackChanges({
  collection: 'orders',
  created: false,
  title: (d) => `Замовлення №${d.orderNumber ?? d.id}`,
  product: () => null,
  fields: [
    { path: 'status', label: 'Етап', labels: words(ORDER_STAGES) },
    { path: 'paymentStatus', label: 'Оплата', labels: words(PAYMENT_STATUSES) },
    { path: 'payment.prepaid', label: 'Передоплата отримана', kind: 'money' },
    { path: 'cancelReason', label: 'Причина скасування', labels: words(CANCEL_REASONS) },
    { path: 'delivery.waybill', label: 'ТТН' },
    { path: 'delivery.summary', label: 'Доставка' },
    { path: 'payment.receiptFiscalCode', label: 'Фіскальний чек' },
    { path: 'amount', label: 'Сума', kind: 'money' },
    { path: 'contact.fullName', label: 'Покупець' },
    { path: 'contact.phone', label: 'Телефон' },
    { path: 'managerNote', label: 'Нотатка менеджера' },
  ],
})

/** afterDelete on orders: the order's «Хронологія» rows go with it — no buyer's name / phone left in change-log. */
export const forgetOrderHistory: CollectionAfterDeleteHook = async ({ id, req }) => {
  await req.payload.delete({
    collection: 'change-log',
    where: { and: [{ collection: { equals: 'orders' } }, { docId: { equals: Number(id) } }] },
    overrideAccess: true,
    req,
  })
}

/** The staff member behind an action of the order panel / the orders list (their saves don't pass req). */
export function staffSource(req: PayloadRequest): ChangeSource {
  const u = req.user as { id?: number; name?: string | null; email?: string | null } | null
  return { kind: 'admin', who: u?.name || u?.email || 'Працівник', user: u?.id }
}

/** The automatic paths, as the timeline names them. */
export const SOURCES = {
  np: { kind: 'system', who: 'Нова Пошта', note: 'Трекінг Нової Пошти' },
  stale: { kind: 'system', who: 'Система', note: 'Не оплачене вчасно' },
  wayforpay: { kind: 'system', who: 'WayForPay', note: 'Відповідь платіжної системи' },
} as const satisfies Record<string, ChangeSource>
