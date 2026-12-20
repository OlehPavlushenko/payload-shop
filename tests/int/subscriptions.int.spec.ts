// @vitest-environment node
// Integration test (vitest, `pnpm test:int`): subscriptions on the server — the buyer's signed link (subPath /
// subByKey), days (daysUntil), the actions (skip, move, interval, quantity, payment, pause, resume, cancel, called
// and the guards for a cancelled / pending / paused one), and the orders hook (the first order paid → active;
// cancelled → closed; a later delivery cancelled → only noted). A fake Payload (in-memory tables) and a mocked
// lib/notify.server; no database, nothing sent.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Payload, PayloadRequest } from 'payload'

vi.hoisted(() => {
  process.env.PAYLOAD_SECRET = 'test-secret-for-subscriptions'
})
const alerts: string[] = []
vi.mock('@/lib/notify.server', () => ({
  notify: async (_p: unknown, _e: unknown, a: { title: string }) => {
    alerts.push(a.title)
  },
}))

import { kyivDay } from '@/lib/dates'
import { act } from '@/lib/subscriptions.server'
import { daysUntil, subByKey, subPath } from '@/lib/subscriptionKit.server'
import { subscriptionOrderHook } from '@/lib/subscriptionStart.server'
import type { Order, Subscription } from '@/payload-types'

type Row = Record<string, unknown> & { id: number }
let tables: Record<string, Row[]>

const payload = {
  findGlobal: async () => ({ subscriptions: { intervals: '30, 45', remindDays: 3, cod: 'yes' } }),
  find: async ({
    collection,
    where,
  }: {
    collection: string
    where?: Record<string, { equals?: unknown; in?: unknown[] }>
  }) => {
    let docs = tables[collection] ?? []
    if (where?.originOrder) docs = docs.filter((r) => r.originOrder === where.originOrder.equals)
    if (where?.id?.in) docs = docs.filter((r) => (where.id.in as number[]).includes(r.id))
    return { docs, hasNextPage: false }
  },
  findByID: async ({ collection, id }: { collection: string; id: number }) => {
    const row = (tables[collection] ?? []).find((r) => r.id === id)
    if (!row) throw new Error('not found')
    return row
  },
  update: async ({ collection, id, data }: { collection: string; id: number; data: Row }) =>
    Object.assign(
      tables[collection].find((r) => r.id === id)!,
      data,
    ),
  logger: { error: () => {} },
} as unknown as Payload

const day = (n: number) => {
  const d = new Date(Date.parse(`${kyivDay()}T00:00:00Z`) + n * 86_400_000)
  return `${d.toISOString().slice(0, 10)}T12:00:00.000Z`
}
const sub = (o: Partial<Subscription> = {}): Subscription => {
  const row = {
    id: 5,
    status: 'active',
    days: 30,
    nextDate: day(10),
    payment: 'card',
    count: 1,
    originOrder: 1001,
    lines: [{ product: 1, quantity: 1, title: 'Хлорофіл' }],
    contact: { fullName: 'Олена', phone: '+380671234567' },
    form: { payment: 'card' },
    cycle: { remindedAt: '2026-01-01T00:00:00.000Z', dayRemindedAt: null, needsCall: false },
    timeline: [],
    ...o,
  } as unknown as Subscription
  tables.subscriptions = [row as unknown as Row]
  return row
}

beforeEach(() => {
  tables = { subscriptions: [], orders: [], products: [] }
  alerts.length = 0
})

describe('the buyer’s link', () => {
  it('opens only with its own signature', async () => {
    sub()
    const key = subPath(5).split('/').pop()!
    expect((await subByKey(payload, key))?.id).toBe(5)
    expect(await subByKey(payload, `6.${key.split('.')[1]}`)).toBeNull()
    expect(await subByKey(payload, '5.short')).toBeNull()
  })

  it('counts whole Kyiv days', () => {
    expect(daysUntil(day(0))).toBe(0)
    expect(daysUntil(day(3))).toBe(3)
    expect(daysUntil(day(-2))).toBe(-2)
    expect(daysUntil(null)).toBe(0)
  })
})

describe('act', () => {
  it('skips a delivery by one interval and starts a new cycle', async () => {
    const r = await act(payload, sub(), { action: 'skip' })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.sub.nextDate).toBe(day(40))
    expect(r.sub.cycle).toEqual({ remindedAt: null, dayRemindedAt: null, needsCall: false })
    expect(r.sub.timeline?.at(-1)).toMatchObject({ kind: 'skip', by: 'Покупець' })
  })

  it('moves only to tomorrow … 4 months ahead', async () => {
    expect(await act(payload, sub(), { action: 'move', date: day(0).slice(0, 10) })).toMatchObject({
      ok: false,
    })
    expect(
      await act(payload, sub(), { action: 'move', date: day(121).slice(0, 10) }),
    ).toMatchObject({ ok: false })
    const r = await act(payload, sub({ status: 'paused', pausedUntil: day(20) }), {
      action: 'move',
      date: day(5).slice(0, 10),
    })
    expect(r).toMatchObject({
      ok: true,
      sub: { status: 'active', pausedUntil: null, nextDate: day(5) },
    })
  })

  it('lets the buyer pick the shop’s intervals, a manager any 7–180', async () => {
    expect(await act(payload, sub(), { action: 'interval', days: 45 })).toMatchObject({
      ok: true,
      sub: { days: 45 },
    })
    expect(await act(payload, sub(), { action: 'interval', days: 20 })).toMatchObject({
      ok: false,
      message: 'Такого інтервалу немає.',
    })
    expect(
      await act(payload, sub(), { action: 'interval', days: 20 }, { staff: true }),
    ).toMatchObject({ ok: true, sub: { days: 20 } })
  })

  it('keeps a quantity within 1–20 and changes the payment', async () => {
    expect(await act(payload, sub(), { action: 'quantity', line: 0, quantity: 21 })).toMatchObject({
      ok: false,
    })
    const q = await act(payload, sub(), { action: 'quantity', line: 0, quantity: 3 })
    expect(q.ok && q.sub.lines?.[0].quantity).toBe(3)
    const p = await act(payload, sub(), { action: 'payment', payment: 'cod' })
    expect(p).toMatchObject({ ok: true, sub: { payment: 'cod', form: { payment: 'cod' } } })
  })

  it('pauses for 1–3 months and resumes no sooner than the reminder days', async () => {
    const p = await act(payload, sub(), { action: 'pause', months: 2 })
    expect(p).toMatchObject({
      ok: true,
      sub: { status: 'paused', pausedUntil: day(60), nextDate: day(60) },
    })
    expect(await act(payload, sub({ status: 'paused' }), { action: 'skip' })).toMatchObject({
      message: 'Підписка на паузі.',
    })
    const r = await act(payload, sub({ status: 'paused', nextDate: day(1) }), { action: 'resume' })
    expect(r).toMatchObject({ ok: true, sub: { status: 'active', nextDate: day(3) } })
  })

  it('cancels with a reason, tells the managers only when the buyer did it', async () => {
    const r = await act(payload, sub(), { action: 'cancel', reason: 'nope', note: ' дорого ' })
    expect(r).toMatchObject({
      ok: true,
      sub: { status: 'cancelled', cancel: { reason: 'other', note: 'дорого', saved: false } },
    })
    expect(alerts).toEqual(['🔕 Покупець скасував підписку'])
    await act(payload, sub(), { action: 'cancel', reason: 'other' }, { staff: true, by: 'Марія' })
    expect(alerts).toHaveLength(1)
    expect(tables.subscriptions[0].timeline).toEqual([
      expect.objectContaining({ kind: 'cancel', by: 'Марія' }),
    ])
  })

  it('refuses a cancelled one, waits for a pending one, «called» is for staff', async () => {
    expect(await act(payload, sub({ status: 'cancelled' }), { action: 'skip' })).toMatchObject({
      ok: false,
    })
    expect(await act(payload, sub({ status: 'pending' }), { action: 'skip' })).toMatchObject({
      message: 'Підписка почнеться, щойно перше замовлення буде оплачене.',
    })
    expect(
      await act(payload, sub({ status: 'pending' }), { action: 'cancel', reason: 'other' }),
    ).toMatchObject({ ok: true })
    expect(await act(payload, sub(), { action: 'called' })).toMatchObject({ ok: false })
    const c = await act(
      payload,
      sub({ cycle: { needsCall: true } }),
      { action: 'called', note: 'ок' },
      { staff: true },
    )
    expect(c.ok && c.sub.cycle?.needsCall).toBe(false)
  })

  it('confirms one delivery once in two days', async () => {
    const s = sub({
      timeline: [
        { at: new Date().toISOString(), kind: 'order', note: 'Замовлення №1002', by: 'Покупець' },
      ],
    })
    expect(await act(payload, s, { action: 'confirm' })).toMatchObject({
      ok: false,
      message: 'Цю доставку вже підтверджено: Замовлення №1002.',
    })
  })
})

describe('subscriptionOrderHook', () => {
  const run = async (doc: Partial<Order>, previousDoc: Partial<Order>) => {
    subscriptionOrderHook({
      doc,
      previousDoc,
      operation: 'update',
      req: { payload } as PayloadRequest,
    } as never)
    await new Promise((r) => setTimeout(r, 10))
  }

  it('starts a pending subscription when its first order is paid', async () => {
    sub({ status: 'pending' })
    await run(
      { orderNumber: 1001, paymentStatus: 'paid', subscription: { ref: 5, seq: 1 } },
      { paymentStatus: 'pending' },
    )
    expect(tables.subscriptions[0]).toMatchObject({ status: 'active' })
  })

  it('closes it when the first order is cancelled or refunded', async () => {
    sub()
    await run(
      { orderNumber: 1001, status: 'refunded', subscription: { ref: 5, seq: 1 } },
      { status: 'completed' },
    )
    expect(tables.subscriptions[0]).toMatchObject({
      status: 'cancelled',
      cancel: { note: 'Замовлення №1001 повернене' },
    })
  })

  it('only notes a later delivery’s cancellation', async () => {
    sub({ count: 3 })
    await run(
      { orderNumber: 1009, status: 'cancelled', subscription: { ref: 5, seq: 3 } },
      { status: 'processing' },
    )
    expect(tables.subscriptions[0].status).toBe('active')
    expect(tables.subscriptions[0].timeline).toEqual([
      expect.objectContaining({ kind: 'order-cancel' }),
    ])
  })
})
