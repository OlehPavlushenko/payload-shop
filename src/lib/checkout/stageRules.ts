// What a manager may do with an order, by its state — one place for the order panel (components/admin/OrderPanel:
// greyed buttons with the reason) and the endpoints that act (collections/Orders/endpoints/manage, bulk, the orders
// beforeChange guard):
//   - an order paid in advance (card, bank transfer, the prepayment of a cash order) isn't sent before the money comes;
//   - «Отримане» follows «Відправлене»; from it only one step back (a misclick), else «Повернення коштів»;
//   - a cancel puts the goods back, so it is refused once money was taken (refund first) or the parcel is on its way;
//   - «Позначити оплаченим» only for an order still waiting for money; for a cash order waiting for its prepayment it
//     records the prepayment instead (the rest is still paid at the post office);
//   - a fiscal receipt only for money received.
// cashDue: what the buyer still pays at the post office (messages, the parcel's cash on delivery). Plain TypeScript.

type O = {
  status?: string | null
  paymentStatus?: string | null
  amount?: number | null
  payment?: { type?: string | null; prepay?: number | null; prepaid?: number | null } | null
  delivery?: { waybill?: string | null } | null
}

const CLOSED = ['cancelled', 'refunded', 'partiallyRefunded']

/** A cash order still waiting for its card prepayment. */
export const prepayDue = (o: O) =>
  o.payment?.type === 'cod' &&
  (o.payment?.prepay ?? 0) > 0 &&
  !o.payment?.prepaid &&
  o.paymentStatus !== 'paid'

/** What the buyer pays at the post office, kopecks: 0 unless cash on delivery not marked paid; less a prepayment. */
export const cashDue = (o: O) =>
  o.payment?.type === 'cod' && o.paymentStatus !== 'paid'
    ? Math.max(0, (o.amount ?? 0) - (o.payment?.prepaid ?? 0))
    : 0

/** Why the buyer can't pay (again) or switch the way of paying from the thank-you page, or null: only an order still
 * waiting for its money. A refunded one turned «waiting» could be marked paid by an old signed answer. */
export function payAgainBlock(o: O): string | null {
  if (o.paymentStatus === 'paid') return 'Замовлення вже оплачено'
  if (o.status === 'cancelled') return 'Замовлення скасовано'
  const open =
    ['processing', 'confirmed'].includes(o.status ?? '') &&
    ['pending', 'failed', 'cod'].includes(o.paymentStatus ?? '')
  return !open || o.payment?.prepaid || o.delivery?.waybill
    ? 'Оплату цього замовлення вже не змінити. Зателефонуйте нам.'
    : null
}

/** Why the order still waits for money before it may go out, or null. */
export function unpaidReason(o: O): string | null {
  if (o.paymentStatus === 'paid') return null
  const type = o.payment?.type
  if (type === 'card' && (o.amount ?? 0) > 0) return 'Замовлення ще не оплачене карткою.'
  if (type === 'bank' && (o.amount ?? 0) > 0) return 'Переказ на рахунок ще не надійшов.'
  if (prepayDue(o)) return 'Передоплату ще не внесено.'
  return null
}

/** Why the order can't be moved to this stage, or null. */
export function stageBlock(o: O, to: string): string | null {
  if (CLOSED.includes(o.status ?? ''))
    return 'Замовлення скасоване або повернене — етап не змінюється.'
  // «Покупець отримав» by mistake: one step back to «Відправлене»; further back the goods would look unsent
  if (o.status === 'completed' && to !== 'completed' && to !== 'shipped')
    return 'Отримане замовлення можна повернути лише на «Відправлене». Якщо покупець повертає товар — «Повернення коштів».'
  if (to === 'shipped' || to === 'completed') {
    const unpaid = unpaidReason(o)
    if (unpaid)
      return `${unpaid} Відправити можна після оплати: дочекайтесь її або позначте «Оплачено», коли гроші прийшли.`
  }
  if (to === 'completed' && o.status !== 'shipped')
    return '«Отримане» — лише після «Відправлене»: спершу відправте замовлення.'
  return null
}

/** Why a ТТН can't be made for the order yet, or null. */
export function waybillBlock(o: O): string | null {
  if (CLOSED.includes(o.status ?? '') || o.status === 'completed')
    return 'Замовлення закрите — ТТН не потрібна.'
  const unpaid = unpaidReason(o)
  return unpaid ? `${unpaid} ТТН створюється після оплати.` : null
}

/** Why the order can't be cancelled (the goods go back to stock), or null. */
export function cancelBlock(o: O, reason?: string): string | null {
  if (o.status === 'cancelled') return 'Замовлення вже скасоване.'
  if (CLOSED.includes(o.status ?? ''))
    return 'По замовленню вже є повернення — решту оформіть через «Повернення коштів».'
  if (o.status === 'completed')
    return 'Отримане замовлення не скасовують — лише «Повернення коштів».'
  if (o.paymentStatus === 'paid')
    return 'Замовлення вже оплачене: спочатку оформіть «Повернення коштів» — воно поверне гроші й товари.'
  // The parcel is on its way: cancelling would put goods on the shelf that aren't there
  if (o.status === 'shipped' && o.delivery?.waybill && reason !== 'refused')
    return 'Посилка вже відправлена. Якщо її ще не передали перевізнику — спершу «Видалити ТТН»; якщо покупець не забрав — причина «Не забрав посилку», коли посилка повернеться.'
  return null
}

/** The prepayment taken by card that a cancel must return by hand, kopecks (0 = none). */
export const prepayToReturn = (o: O) => (o.payment?.type === 'cod' ? (o.payment?.prepaid ?? 0) : 0)

/** «Позначити оплаченим»: what it does now ('paid' | 'prepaid') or why it can't, for the button and the endpoints. */
export function paidAction(
  o: O,
): { kind: 'paid' | 'prepaid'; label: string } | { kind: null; why: string } {
  if (
    o.status === 'cancelled' ||
    CLOSED.includes(o.paymentStatus ?? '') ||
    CLOSED.includes(o.status ?? '')
  )
    return { kind: null, why: 'Замовлення скасоване або гроші вже повернули.' }
  if (o.paymentStatus === 'paid') return { kind: null, why: 'Вже оплачено.' }
  if (prepayDue(o)) return { kind: 'prepaid', label: 'Передоплату отримано' }
  // Cash on delivery is paid at the post office: «оплачено» before the parcel goes would make the ТТН without the cash
  if (o.payment?.type === 'cod' && o.status !== 'shipped' && o.status !== 'completed')
    return {
      kind: null,
      why: 'Накладений платіж позначають оплаченим, коли гроші прийшли від перевізника — після відправки.',
    }
  return { kind: 'paid', label: 'Позначити оплаченим' }
}

/** Why the shop's fiscal receipt isn't issued here, or null: it records money received; cash on delivery is the
 * carrier's receipt when codByCarrier (Nova Poshta «Контроль оплати», CheckoutSettings.fiscal). */
export function receiptBlock(o: O, codByCarrier = true): string | null {
  if (o.status === 'cancelled' || o.status === 'refunded') return 'Замовлення скасоване.'
  if (o.payment?.type === 'cod' && codByCarrier)
    return (o.payment?.prepaid ?? 0) > 0
      ? 'Суму на пошті фіскалізує Нова Пошта («Контроль оплати»). Чек на передоплату карткою поки видайте в кабінеті Checkbox.'
      : 'Чек за накладений платіж видає Нова Пошта («Контроль оплати») — магазину видавати не треба.'
  if (o.paymentStatus !== 'paid' && o.paymentStatus !== 'partiallyRefunded')
    return 'Чек видається, коли гроші отримані (оплату позначено).'
  return null
}
