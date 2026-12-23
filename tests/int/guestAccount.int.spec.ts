// @vitest-environment node
// Integration test (vitest, `pnpm test:int`): the buyer's cabinet (lib/account.server) attaches guest orders with the
// same e-mail on a normal shop and writes nothing in the read-only demo, where any write fails the page (2026-12-23:
// /account and /orders of the demo answered 500). Stubs, no database.
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const update = vi.fn()
const find = vi.fn(async () => ({ docs: [{ id: 5 }] }))
vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('next/headers', () => ({ headers: async () => new Headers() }))
vi.mock('payload', () => ({
  getPayload: async () => ({
    auth: async () => ({ user: { id: 1, collection: 'users', email: 'Demo@example.test' } }),
    update,
    find,
  }),
}))

import { accountOrders } from '@/lib/account.server'

beforeEach(() => {
  update.mockClear()
  vi.stubEnv('NODE_ENV', 'production')
})
afterEach(() => vi.unstubAllEnvs())

it('attaches guest orders on a normal shop', async () => {
  vi.stubEnv('GUEST_ADMIN', '')
  expect((await accountOrders()).orders).toHaveLength(1)
  expect(update).toHaveBeenCalledOnce()
})

it('only reads in the demo', async () => {
  vi.stubEnv('GUEST_ADMIN', '1')
  expect((await accountOrders()).orders).toHaveLength(1)
  expect(update).not.toHaveBeenCalled()
})
