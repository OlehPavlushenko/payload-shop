// An order's «Хронологія»: the orders' change-log hooks (lib/orders/orderHistory.server) write who changed the stage /
// ТТН / note (the staff member named by staffSource, Nova Poshta, a buyer), nothing on creation or on an untracked
// save; lib/orders/timeline.server turns the rows, payment.log, refunds and SMS into lines, newest first, without a
// repeated WayForPay approval. Payload is a stand-in. Vitest.
import type { PayloadRequest } from 'payload'
import { describe, expect, it } from 'vitest'

import { orderHistory, SOURCES, staffSource } from '@/lib/orders/orderHistory.server'
import { changeLine, orderTimeline } from '@/lib/orders/timeline.server'
import type { Order } from '@/payload-types'

type Row = { who: string; source: string; changes: { label: string; from: string; to: string }[] }

async function save(
  before: Record<string, unknown> | null,
  after: Record<string, unknown>,
  ctx: Record<string, unknown> = {},
  user: unknown = null,
) {
  const rows: Row[] = []
  const req = {
    user,
    query: {},
    payload: { create: async ({ data }: { data: Row }) => void rows.push(data) },
  } as unknown as PayloadRequest
  const context = { ...ctx }
  const operation = before ? 'update' : 'create'
  await orderHistory.beforeChange({
    data: after,
    operation,
    originalDoc: before,
    req,
    context,
  } as never)
  await orderHistory.afterChange({ doc: after, operation, req, context } as never)
  return rows
}

const order = {
  id: 7,
  orderNumber: 1007,
  status: 'processing',
  paymentStatus: 'cod',
  amount: 18900,
}

describe('order change-log', () => {
  it('names the staff member of a panel action', async () => {
    const req = { user: { id: 3, name: 'Олена' } } as unknown as PayloadRequest
    const rows = await save(
      order,
      { ...order, status: 'confirmed' },
      { changeSource: staffSource(req) },
    )
    expect(rows).toHaveLength(1)
    expect(rows[0].who).toBe('Олена')
    expect(rows[0].source).toBe('admin')
    expect(changeLine(rows[0].changes[0] as never)).toBe('Етап: Нове → Підтверджене')
  })

  it('writes nothing on creation or on an untracked save', async () => {
    expect(await save(null, order)).toEqual([])
    expect(await save(order, { ...order, updatedAt: 'x' })).toEqual([])
  })

  it('names Nova Poshta and a buyer', async () => {
    const np = await save(order, { ...order, status: 'completed' }, { changeSource: SOURCES.np })
    expect(np[0].who).toBe('Нова Пошта')
    const buyer = await save(
      order,
      { ...order, status: 'cancelled' },
      {},
      {
        id: 9,
        name: 'Аня',
        collection: 'users',
        roles: ['customer'],
      },
    )
    expect(buyer[0].who).toBe('Аня')
    expect(buyer[0].source).toBe('system')
  })
})

describe('changeLine', () => {
  it('shows the added line of a note, a new ТТН, a removed one', () => {
    expect(
      changeLine({
        label: 'Нотатка менеджера',
        from: '',
        to: '',
        was: 'Дзвонити після 18',
        now: 'Дзвонити після 18\nПокласти пробник',
      }),
    ).toBe('Нотатка: Покласти пробник')
    expect(changeLine({ label: 'ТТН', from: '—', to: '20450000000001' })).toBe(
      'ТТН: 20450000000001',
    )
    expect(changeLine({ label: 'ТТН', from: '20450000000001', to: '—' })).toBe(
      'ТТН: прибрано (20450000000001)',
    )
  })
})

describe('orderTimeline', () => {
  it('merges the sources newest first and skips a WayForPay approval already logged', async () => {
    const t0 = '2026-12-18T10:00:00.000Z'
    const paidAt = '2026-12-18T10:05:00.000Z'
    const payload = {
      find: async ({ collection }: { collection: string }) =>
        collection === 'change-log'
          ? {
              docs: [
                {
                  createdAt: paidAt,
                  who: 'WayForPay',
                  changes: [{ label: 'Оплата', from: 'Очікує оплати', to: 'Оплачено' }],
                },
              ],
            }
          : {
              docs: [
                {
                  createdAt: '2026-12-18T11:00:00.000Z',
                  event: 'shipped',
                  status: 'sent',
                  provider: 'TurboSMS',
                },
              ],
            },
    }
    const o = {
      id: 7,
      orderNumber: 1007,
      amount: 18900,
      createdAt: t0,
      source: { channel: 'direct' },
      payment: {
        log: `[2026-12-18T10:05:20.000Z] WFP-1: Approved 1100 Ok\n[2026-12-18T10:02:00.000Z] WFP-0: Declined 1101 Card limit`,
      },
      refunds: [{ at: '2026-12-19T09:00:00.000Z', by: 'Олена', money: 5000 }],
    } as unknown as Order
    const t = await orderTimeline(payload as never, o)
    expect(t.map((e) => e.title)).toEqual([
      'Повернення коштів 50\u00a0₴',
      'SMS покупцю: відправлено, ТТН',
      'Оплата: Очікує оплати → Оплачено',
      'Оплата карткою не пройшла',
      'Замовлення оформлено',
    ])
    expect(t.at(-1)?.lines).toEqual(['Сума 189\u00a0₴', 'Звідки: Прямий захід'])
  })
})

describe('orderTimeline, money to give back', () => {
  it('marks a card payment for a cancelled order red, folds a refund’s own row, names a subscription order', async () => {
    const refundAt = '2026-12-19T09:00:00.000Z'
    const payload = {
      find: async ({ collection }: { collection: string }) =>
        collection === 'change-log'
          ? {
              docs: [
                {
                  createdAt: '2026-12-19T09:00:10.000Z',
                  who: 'Олена',
                  changes: [
                    {
                      label: 'Етап',
                      from: 'Отримане',
                      to: 'Повернене',
                      path: 'status',
                      now: 'refunded',
                    },
                  ],
                },
              ],
            }
          : { docs: [] },
    }
    const o = {
      id: 8,
      orderNumber: 1008,
      amount: 10000,
      createdAt: '2026-12-18T10:00:00.000Z',
      source: { channel: 'subscription', utmSource: 'subscription' },
      payment: {
        log: '[2026-12-18T12:00:00.000Z] WFP-2: Approved 1100 Ok — замовлення вже скасоване / повернене, гроші треба повернути',
      },
      refunds: [{ at: refundAt, by: 'Олена', money: 10000 }],
    } as unknown as Order
    const t = await orderTimeline(payload as never, o)
    expect(t.map((e) => e.title)).toEqual([
      'Повернення коштів 100\u00a0₴',
      'Оплата карткою — гроші треба повернути',
      'Замовлення оформлено',
    ])
    expect(t[1].tone).toBe('bad')
    expect(t[1].lines).toEqual(['замовлення вже скасоване / повернене, гроші треба повернути'])
    expect(t[2].who).toBe('Підписка')
  })
})
