// @vitest-environment node
// Integration test (vitest, `pnpm test:int`): the guest admin (lib/guest) — requests that write are refused only while
// GUEST_ADMIN=1, reads pass; sealDb (lib/guest.server) covers every writing method of Payload's adapter; the guest
// strategy lets in only with the flag, the cookie and the made-up account. Stubs, no database.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { findCities, findPoints } from '@/lib/checkout/carriers.server'
import { demoCities, demoPoints } from '@/lib/checkout/demoDirectory'
import { GUEST_COOKIE, GUEST_MESSAGE, guestAnswer, guestTarget } from '@/lib/guest'
import { LOCAL_WRITES, sealDb, WRITES } from '@/lib/guest.server'
import { guestAdmin } from '@/plugins/guestAdmin'

const ask = (method: string, path: string, headers: Record<string, string> = {}) =>
  guestAnswer(new Request(`http://shop.test${path}`, { method, headers }))

// A machine's own .env must not decide the result
beforeEach(() => {
  vi.stubEnv('NODE_ENV', 'production')
  for (const k of [
    'WAYFORPAY_SECRET_KEY',
    'TELEGRAM_BOT_TOKEN',
    'CHECKBOX_LICENSE_KEY',
    'NOVA_POSHTA_API_KEY',
    'SENDPULSE_CLIENT_SECRET',
    'ANTHROPIC_API_KEY',
    'TURBOSMS_TOKEN',
    'SMTP_PASS',
  ])
    vi.stubEnv(k, '')
})
afterEach(() => vi.unstubAllEnvs())

describe('guestAnswer', () => {
  it('is silent on a normal shop', () => {
    vi.stubEnv('GUEST_ADMIN', '')
    expect(ask('DELETE', '/api/orders/1')).toBeNull()
    expect(ask('POST', '/api/users/login')).toBeNull()
  })

  it('refuses everything that writes', async () => {
    vi.stubEnv('GUEST_ADMIN', '1')
    for (const [m, p] of [
      ['PATCH', '/api/products/1'],
      ['PUT', '/api/products/1'],
      ['DELETE', '/api/orders/1'],
      ['POST', '/api/orders/1/manage'],
      ['POST', '/api/orders/manual/create'],
      ['POST', '/api/users/login'],
      ['POST', '/api/users/forgot-password'],
      ['POST', '/api/graphql'],
      ['POST', '/api/globals/checkout-settings'],
      ['GET', '/api/payload-jobs/run'],
      ['POST', '/next/checkout'],
      ['POST', '/next/checkout?a=/next/cart/price'],
    ])
      expect(ask(m, p)?.status, `${m} ${p}`).toBe(403)
    expect(await ask('PATCH', '/api/products/1')?.json()).toMatchObject({
      ok: false,
      message: GUEST_MESSAGE,
      errors: [{ message: GUEST_MESSAGE }],
    })
  })

  it('lets reads through', () => {
    vi.stubEnv('GUEST_ADMIN', '1')
    expect(ask('GET', '/api/orders')).toBeNull()
    expect(ask('POST', '/api/orders/manual/preview')).toBeNull()
    // Next hands «?view» over as «?view=»
    expect(ask('POST', '/api/subscriptions/3/manage?view=')).toBeNull()
    expect(ask('POST', '/api/subscriptions/3/manage')?.status).toBe(403)
    expect(ask('POST', '/api/media', { 'X-Payload-HTTP-Method-Override': 'GET' })).toBeNull()
    // GraphQL would run a mutation in spite of this header
    expect(ask('POST', '/api/graphql', { 'X-HTTP-Method-Override': 'GET' })?.status).toBe(403)
    expect(ask('DELETE', '/api/media', { 'X-Payload-HTTP-Method-Override': 'GET' })?.status).toBe(
      403,
    )
  })

  it('lets the preview of changed goods through and drops the checkout draft quietly', () => {
    vi.stubEnv('GUEST_ADMIN', '1')
    expect(ask('POST', '/api/orders/1/manage?plan')).toBeNull()
    expect(ask('DELETE', '/api/orders/1?plan')?.status).toBe(403)
    expect(ask('POST', '/next/checkout/draft')?.status).toBe(204)
  })

  it('goes on only to a page of this site', () => {
    expect(guestTarget('/products/x?variant=3')).toBe('/products/x?variant=3')
    expect(guestTarget('/admin/orders')).toBe('/admin/orders')
    for (const bad of [
      '//evil.test',
      '/\\\\evil.test',
      '/\t/evil.test',
      'https://evil.test',
      'javascript:alert(1)',
      '/admin/login',
      '/next/guest',
      '/api/users',
      '/x/..//evil.test',
      null,
    ])
      expect(guestTarget(bad), String(bad)).toBeNull()
  })

  it('has towns and branches without a carrier', () => {
    const [kyiv] = demoCities('ки')
    expect(kyiv.name).toBe('м. Київ')
    expect(demoPoints(kyiv.id, 'branch', '')).toHaveLength(12)
    expect(demoPoints(kyiv.id, 'postomat', '2101')[0].name).toContain('Поштомат №2101')
    expect(demoPoints('other', 'branch', '')).toEqual([])
  })

  it('a shop shown online without a Nova Poshta key offers the made-up directory; a live one does not', async () => {
    vi.stubEnv('NOVA_POSHTA_API_KEY', '')
    vi.stubEnv('OUTBOUND_OFF', '1')
    const [lviv] = await findCities('np', 'Львів')
    expect(lviv.name).toBe('м. Львів')
    expect(await findPoints('np', lviv.id, 'branch', '')).toHaveLength(12)
    vi.stubEnv('OUTBOUND_OFF', '')
    await expect(findCities('np', 'Львів')).rejects.toThrow('Нова Пошта не підключена')
  })

  it('logs out by dropping the cookie', () => {
    vi.stubEnv('GUEST_ADMIN', '1')
    expect(ask('POST', '/api/users/logout')?.headers.get('set-cookie')).toContain('Max-Age=0')
  })
})

describe('sealDb', () => {
  const fake = (readonly = 1, roles = ['admin']) => {
    const db: Record<string, unknown> = {
      name: 'sqlite',
      findOne: async () => 'from the database',
      client: { transaction: async () => 'open' },
      drizzle: { run: vi.fn(), all: async () => [{ query_only: readonly }] },
    }
    for (const w of WRITES) db[w] = async () => 'written'
    const api: Record<string, unknown> = { db, find: async () => ({ docs: [{ roles }] }) }
    for (const w of LOCAL_WRITES) api[w] = async () => 'written'
    return api as unknown as Parameters<typeof sealDb>[0]
  }

  it('refuses every write and keeps preferences quiet', async () => {
    const p = fake()
    await sealDb(p)
    const db = p.db as unknown as Record<string, (a: unknown) => Promise<unknown>>
    for (const w of WRITES)
      await expect(db[w]({ collection: 'orders' }), w).rejects.toThrow(GUEST_MESSAGE)
    expect(
      await db.create({ collection: 'payload-preferences', data: { value: { limit: 5 } } }),
    ).toMatchObject({ value: { limit: 5 } })
    await expect(
      (p.db as unknown as { client: { transaction: () => Promise<unknown> } }).client.transaction(),
    ).rejects.toThrow()
  })

  it('refuses the Local API before a file reaches the disk', async () => {
    const p = fake()
    await sealDb(p)
    const api = p as unknown as Record<string, (a: unknown) => Promise<unknown>>
    for (const w of LOCAL_WRITES)
      await expect(api[w]({ collection: 'review-photos' }), w).rejects.toThrow(GUEST_MESSAGE)
  })

  it('keeps carts in memory, each behind its own number and secret', async () => {
    const p = fake()
    await sealDb(p)
    const db = p.db as unknown as Record<string, (a: unknown) => Promise<{ id: number } | null>>
    const cart = await db.create({ collection: 'carts', data: { secret: 's', items: [1] } })
    const by = (secret: string) => ({
      collection: 'carts',
      where: { and: [{ id: { equals: String(cart?.id) } }, { secret: { equals: secret } }] },
    })
    expect(await db.findOne(by('s'))).toMatchObject({ items: [1] })
    expect(await db.findOne(by('other'))).toBe('from the database')
    await db.updateOne({ collection: 'carts', id: cart?.id, data: { items: [1, 2] } })
    expect(await db.findOne(by('s'))).toMatchObject({ items: [1, 2], secret: 's' })
    await expect(db.updateOne({ collection: 'carts', id: 5, data: {} })).rejects.toThrow()
    await expect(
      db.create({ collection: 'carts', data: { note: 'x'.repeat(30_000) } }),
    ).rejects.toThrow()
  })

  it('does not start on a real shop', async () => {
    await expect(sealDb(fake(1, ['customer']))).rejects.toThrow('not a demo copy')
    vi.stubEnv('WAYFORPAY_SECRET_KEY', 'x')
    await expect(sealDb(fake())).rejects.toThrow('WAYFORPAY_SECRET_KEY')
  })

  it('does not start on a database that stays writable', async () => {
    await expect(sealDb(fake(0))).rejects.toThrow('writable')
  })
})

describe('the guest strategy', () => {
  const run = async (cookie: string, docs: unknown[]) => {
    const config = await guestAdmin({
      collections: [{ slug: 'users', auth: {}, fields: [] }],
    } as never)
    const auth = config.collections?.[0].auth as
      { strategies?: { authenticate: (a: unknown) => Promise<{ user: unknown }> }[] } | undefined
    const s = auth?.strategies?.[0]
    if (!s) return 'none'
    return (
      await s.authenticate({
        headers: new Headers({ cookie }),
        payload: { find: async () => ({ docs }) },
      })
    ).user
  }
  const olena = { id: 1, roles: ['admin'] }

  it('needs the flag, the cookie and the account', async () => {
    vi.stubEnv('GUEST_ADMIN', '')
    expect(await run(`${GUEST_COOKIE}=1`, [olena])).toBe('none')
    vi.stubEnv('GUEST_ADMIN', '1')
    expect(await run('', [olena])).toBeNull()
    expect(await run(`${GUEST_COOKIE}=1`, [])).toBeNull()
    expect(await run(`${GUEST_COOKIE}=1`, [olena])).toMatchObject({ id: 1, collection: 'users' })
  })
})
