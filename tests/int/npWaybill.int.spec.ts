// @vitest-environment node
// Integration test (vitest, `pnpm test:int`): lib/checkout/novaposhta.server createWaybill when Nova Poshta answers
// «success» with an empty list — the manager reads a plain message instead of «Cannot read properties of undefined».
// The NP API (carriers.server np) is mocked per call; a fake Payload gives the sender's branch. Nothing is sent.
import { describe, expect, it, vi } from 'vitest'
import type { Payload } from 'payload'

const answers: Record<string, unknown[]> = {}
vi.mock('@/lib/checkout/carriers.server', () => ({
  np: async (model: string, method: string) => answers[`${model}.${method}`] ?? [],
}))

import { createWaybill } from '@/lib/checkout/novaposhta.server'
import type { Order } from '@/payload-types'

const payload = {
  findGlobal: async () => ({ novaPoshta: { cityRef: 'c1', pointRef: 'p1' } }),
} as unknown as Payload
const order = {
  amount: 50000,
  lines: [{ title: 'Хлорофіл', price: 50000, quantity: 1 }],
  contact: { fullName: 'Олена Коваленко', phone: '+38 (067) 123 45 67' },
  delivery: { carrier: 'np', method: 'warehouse', cityRef: 'c2', pointRef: 'p2' },
} as unknown as Order
const parcel = { weight: 0.5, seats: 1, cod: false }

describe('createWaybill', () => {
  it('says plainly when the recipient or the waybill came back empty', async () => {
    answers['Counterparty.getCounterparties'] = [{ Ref: 'me' }]
    answers['Counterparty.getCounterpartyContactPersons'] = [{ Ref: 'mc', Phones: '380671112233' }]
    await expect(createWaybill(payload, order, parcel)).rejects.toThrow(
      'Нова Пошта не зберегла отримувача',
    )
    answers['Counterparty.save'] = [{ Ref: 'r1', ContactPerson: { data: [{ Ref: 'rc' }] } }]
    await expect(createWaybill(payload, order, parcel)).rejects.toThrow(
      'Нова Пошта не повернула номер ТТН',
    )
    answers['InternetDocument.save'] = [{ IntDocNumber: 20450000000001, Ref: 'd1', CostOnSite: 70 }]
    await expect(createWaybill(payload, order, parcel)).resolves.toMatchObject({
      number: '20450000000001',
      cost: 70,
    })
  })
})
