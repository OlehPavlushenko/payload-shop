// What a manager may do with an order's stage and waybill: an order paid in advance (card, bank transfer, the
// prepayment of a cash order) isn't sent before the money comes, and «Отримане» follows «Відправлене». Shared by
// the order panel (components/admin/OrderPanel: disabled steps with the reason) and the endpoints that change the
// stage or make a ТТН (collections/Orders/endpoints/manage, bulk). Plain TypeScript, no imports.

type O = {
  status?: string | null
  paymentStatus?: string | null
  amount?: number | null
  payment?: { type?: string | null; prepay?: number | null; prepaid?: number | null } | null
}

/** Why the order still waits for money before it may go out, or null. */
export function unpaidReason(o: O): string | null {
  if (o.paymentStatus === 'paid') return null
  const type = o.payment?.type
  if (type === 'card' && (o.amount ?? 0) > 0) return 'Замовлення ще не оплачене карткою.'
  if (type === 'bank' && (o.amount ?? 0) > 0) return 'Переказ на рахунок ще не надійшов.'
  if (type === 'cod' && (o.payment?.prepay ?? 0) > 0 && !o.payment?.prepaid) return 'Передоплату ще не внесено.'
  return null
}

/** Why the order can't be moved to this stage, or null. */
export function stageBlock(o: O, to: string): string | null {
  if (to === 'shipped' || to === 'completed') {
    const unpaid = unpaidReason(o)
    if (unpaid) return `${unpaid} Відправити можна після оплати: дочекайтесь її або позначте «Оплачено», коли гроші прийшли.`
  }
  if (to === 'completed' && o.status !== 'shipped') return '«Отримане» — лише після «Відправлене»: спершу відправте замовлення.'
  return null
}

/** Why a ТТН can't be made for the order yet, or null. */
export function waybillBlock(o: O): string | null {
  const unpaid = unpaidReason(o)
  return unpaid ? `${unpaid} ТТН створюється після оплати.` : null
}
