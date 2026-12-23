// @vitest-environment node
// Integration test (vitest, `pnpm test:int`): what a manager may do with an order by its state (lib/checkout/stageRules)
// — no ТТН / «Відправлене» / «Отримане» before the money of a card, bank or prepaid order; «Отримане» only after
// «Відправлене», one step back from it; no cancel once paid, received or on its way; «Оплачено» never on a cancelled
// order and a cash order's prepayment recorded as such; receipts only for money received; the cash part at the post
// office. No database.
import { describe, expect, it } from 'vitest'

import {
  cancelBlock,
  cashDue,
  paidAction,
  payAgainBlock,
  receiptBlock,
  stageBlock,
  unpaidReason,
  waybillBlock,
} from '@/lib/checkout/stageRules'

const card = {
  status: 'processing',
  paymentStatus: 'pending',
  amount: 129600,
  payment: { type: 'card' },
}
const cod = { status: 'processing', paymentStatus: 'cod', amount: 129600, payment: { type: 'cod' } }
const codPrepay = {
  status: 'processing',
  paymentStatus: 'pending',
  amount: 129600,
  payment: { type: 'cod', prepay: 15000 },
}

describe('order stage rules', () => {
  it('an unpaid card / bank / prepay order is not sent', () => {
    for (const o of [
      card,
      { ...card, payment: { type: 'bank' } },
      codPrepay,
      { ...card, paymentStatus: 'failed' },
    ]) {
      expect(unpaidReason(o)).toBeTruthy()
      expect(stageBlock(o, 'shipped')).toBeTruthy()
      expect(stageBlock(o, 'completed')).toBeTruthy()
      expect(waybillBlock(o)).toBeTruthy()
      expect(stageBlock(o, 'confirmed')).toBeNull()
    }
  })
  it('paid and plain cash orders go out', () => {
    for (const o of [
      { ...card, paymentStatus: 'paid' },
      cod,
      {
        ...codPrepay,
        paymentStatus: 'cod',
        payment: { type: 'cod', prepay: 15000, prepaid: 15000 },
      },
    ]) {
      expect(stageBlock(o, 'shipped')).toBeNull()
      expect(waybillBlock(o)).toBeNull()
    }
  })
  it('«Отримане» only after «Відправлене», and one step back', () => {
    expect(stageBlock(cod, 'completed')).toMatch(/Відправлене/)
    expect(stageBlock({ ...cod, status: 'confirmed' }, 'completed')).toMatch(/Відправлене/)
    expect(stageBlock({ ...cod, status: 'shipped' }, 'completed')).toBeNull()
    expect(stageBlock({ ...cod, status: 'completed' }, 'shipped')).toBeNull()
    expect(stageBlock({ ...cod, status: 'completed' }, 'processing')).toBeTruthy()
    expect(stageBlock({ ...cod, status: 'cancelled' }, 'processing')).toBeTruthy()
    expect(stageBlock({ ...cod, status: 'partiallyRefunded' }, 'shipped')).toBeTruthy()
  })
  it('cancel', () => {
    expect(cancelBlock(card)).toBeNull()
    expect(cancelBlock({ ...card, paymentStatus: 'paid' })).toMatch(/Повернення/)
    expect(cancelBlock({ ...cod, payment: { type: 'bank' }, paymentStatus: 'paid' })).toMatch(
      /Повернення/,
    )
    expect(cancelBlock({ ...cod, status: 'completed' })).toBeTruthy()
    const sent = { ...cod, status: 'shipped', delivery: { waybill: '20450000000000' } }
    expect(cancelBlock(sent)).toMatch(/Видалити ТТН/)
    expect(cancelBlock(sent, 'refused')).toBeNull()
    expect(cancelBlock({ ...cod, status: 'cancelled' })).toBeTruthy()
  })
  it('«Позначити оплаченим»', () => {
    expect(paidAction({ ...card, status: 'cancelled' }).kind).toBeNull()
    expect(paidAction({ ...card, paymentStatus: 'refunded' }).kind).toBeNull()
    expect(paidAction({ ...card, paymentStatus: 'paid' }).kind).toBeNull()
    expect(paidAction({ ...card, payment: { type: 'bank' } }).kind).toBe('paid')
    expect(paidAction(codPrepay).kind).toBe('prepaid')
    expect(paidAction({ ...codPrepay, paymentStatus: 'failed' }).kind).toBe('prepaid')
    // cash on delivery: paid only once the parcel went (else the ТТН would carry no cash)
    expect(paidAction(cod).kind).toBeNull()
    expect(paidAction({ ...cod, status: 'shipped' }).kind).toBe('paid')
    expect(paidAction({ ...cod, status: 'completed' }).kind).toBe('paid')
  })
  it('receipt only for money received', () => {
    expect(receiptBlock(card)).toBeTruthy()
    expect(receiptBlock(cod)).toBeTruthy()
    expect(receiptBlock({ ...cod, paymentStatus: 'paid', status: 'completed' })).toMatch(
      /Нова Пошта/,
    )
    expect(receiptBlock({ ...cod, paymentStatus: 'paid', status: 'completed' }, false)).toBeNull()
    expect(receiptBlock({ ...card, paymentStatus: 'paid' })).toBeNull()
    expect(receiptBlock({ ...card, paymentStatus: 'paid', status: 'cancelled' })).toBeTruthy()
  })
  it('cash at the post office', () => {
    expect(cashDue(card)).toBe(0)
    expect(cashDue(cod)).toBe(129600)
    expect(cashDue({ ...cod, paymentStatus: 'paid' })).toBe(0)
    expect(cashDue({ ...cod, payment: { type: 'cod', prepay: 15000, prepaid: 15000 } })).toBe(
      114600,
    )
  })
})

describe('paying again from the thank-you page', () => {
  it('an order still waiting for its money: card, declined, cash, prepayment', () => {
    for (const o of [card, { ...card, paymentStatus: 'failed' }, cod, codPrepay])
      expect(payAgainBlock(o)).toBeNull()
  })
  it('never one paid, prepaid, sent, received, refunded or cancelled', () => {
    for (const o of [
      { ...card, paymentStatus: 'paid' },
      { ...codPrepay, paymentStatus: 'cod', payment: { ...codPrepay.payment, prepaid: 15000 } },
      { ...cod, delivery: { waybill: '20450000000000' } },
      { ...cod, status: 'shipped' },
      { ...cod, status: 'completed' },
      { ...card, status: 'refunded', paymentStatus: 'refunded' },
      { ...card, status: 'partiallyRefunded', paymentStatus: 'pending' },
      { ...card, status: 'cancelled' },
    ])
      expect(payAgainBlock(o)).toBeTruthy()
  })
})
