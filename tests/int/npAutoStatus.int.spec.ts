// lib/checkout/npAutoStatus.server — «Отримане» from Nova Poshta tracking: received → completed (once), refused → one
// alert and a note (not repeated), an unpaid card order is never completed. NP, Telegram and Payload are stand-ins. Vitest.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const track = vi.hoisted(() => ({ map: {} as Record<string, { stage: string; status: string }> }))
const sent = vi.hoisted(() => ({ alerts: [] as string[] }))
vi.mock('@/lib/checkout/novaposhta.server', () => ({ trackParcels: async () => track.map }))
vi.mock('@/lib/checkout/drafts.server', () => ({ siteUrl: () => 'https://shop.test' }))
vi.mock('@/lib/notify.server', () => ({
  notify: async (_p: unknown, _e: unknown, a: { title: string }) => void sent.alerts.push(a.title),
}))

import { npTrackingRun } from '@/lib/checkout/npAutoStatus.server'

type O = Record<string, unknown> & { id: number }
const fakePayload = (orders: O[]) =>
  ({
    find: async () => ({ docs: orders.filter((o) => o.status === 'shipped') }),
    update: async ({ id, data }: { id: number; data: Partial<O> }) => {
      const o = orders.find((x) => x.id === id)!
      Object.assign(o, data)
      return o
    },
    logger: { warn: () => {}, info: () => {} },
  }) as never

const order = (id: number, ttn: string, extra: Partial<O> = {}): O => ({
  id,
  orderNumber: 1000 + id,
  status: 'shipped',
  paymentStatus: 'pending',
  amount: 50000,
  payment: { type: 'cod' },
  delivery: { carrier: 'np', waybill: ttn },
  contact: { fullName: 'Олена Коваленко', phone: '+380671234567' },
  ...extra,
})

describe('npTrackingRun', () => {
  beforeEach(() => {
    process.env.NOVA_POSHTA_API_KEY = 'test'
    sent.alerts = []
  })

  it('moves a received parcel to «Отримане» and alerts a refusal once', async () => {
    const orders = [order(1, '111'), order(2, '222'), order(3, '333')]
    track.map = {
      '111': { stage: 'good', status: 'Відправлення отримано' },
      '222': { stage: 'bad', status: 'Відмова від отримання' },
      '333': { stage: 'way', status: 'Прямує до міста' },
    }
    const p = fakePayload(orders)
    expect(await npTrackingRun(p)).toEqual({ checked: 3, received: 1, refused: 1 })
    expect(orders[0]!.status).toBe('completed')
    expect(String(orders[0]!.managerNote)).toContain('«Отримане» автоматично')
    expect(orders[1]!.status).toBe('shipped')
    expect(orders[2]!.status).toBe('shipped')
    expect(sent.alerts).toHaveLength(1)
    // The next hour: the refusal is noted, no second alert
    expect(await npTrackingRun(p)).toEqual({ checked: 2, received: 0, refused: 0 })
    expect(sent.alerts).toHaveLength(1)
  })

  it('never completes a card order that is not paid', async () => {
    const orders = [order(4, '444', { payment: { type: 'card' } })]
    track.map = { '444': { stage: 'good', status: 'Відправлення отримано' } }
    await npTrackingRun(fakePayload(orders))
    expect(orders[0]!.status).toBe('shipped')
  })

  it('does nothing without the NP key', async () => {
    delete process.env.NOVA_POSHTA_API_KEY
    expect(await npTrackingRun(fakePayload([order(5, '555')]))).toEqual({
      checked: 0,
      received: 0,
      refused: 0,
    })
  })
})
