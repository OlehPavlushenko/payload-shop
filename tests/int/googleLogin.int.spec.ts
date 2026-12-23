// @vitest-environment node
// Tests for lib/googleLogin.server: whose answer from Google is taken (signature, shop, visit) and whose account it opens
// (Google's id, a sure e-mail, an unconfirmed account's old password gone, never staff, never the first owner). Google and
// the database are stand-ins. Uses vitest, jose.
import { exportJWK, generateKeyPair, createLocalJWKSet, SignJWT } from 'jose'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { accountFor, googleClaims, startGoogle } from '@/lib/googleLogin.server'
import { reverifyNewEmail } from '@/lib/userHooks.server'

vi.mock('@/lib/linkGuestOrders.server', () => ({ linkGuestOrders: vi.fn(async () => 0) }))
const { linkGuestOrders } = await import('@/lib/linkGuestOrders.server')

process.env.GOOGLE_LOGIN_CLIENT_ID = 'shop-id'
process.env.GOOGLE_LOGIN_CLIENT_SECRET = 'shop-secret'

type Key = Awaited<ReturnType<typeof generateKeyPair>>['privateKey']
let google: Key
let stranger: Key
let keys: ReturnType<typeof createLocalJWKSet>
beforeAll(async () => {
  const pair = await generateKeyPair('RS256')
  google = pair.privateKey
  stranger = (await generateKeyPair('RS256')).privateKey
  keys = createLocalJWKSet({
    keys: [{ ...(await exportJWK(pair.publicKey)), kid: 'k', alg: 'RS256' }],
  })
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

const claims = async (over: Record<string, unknown> = {}, key = google) => {
  const token = await new SignJWT({
    email: 'Buyer@Gmail.com',
    email_verified: true,
    name: 'Олена',
    nonce: 'n1',
    iss: 'https://accounts.google.com',
    aud: 'shop-id',
    sub: '42',
    exp: Math.floor(Date.now() / 1000) + 600,
    ...over,
  })
    .setProtectedHeader({ alg: 'RS256', kid: 'k' })
    .sign(key)
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({ id_token: token })),
  )
  return googleClaims('code', { nonce: 'n1', verifier: 'v' }, 'https://shop.test', keys)
}

describe('Google’s answer', () => {
  it('goes there with PKCE, state and nonce', () => {
    const { url, pending } = startGoogle('https://shop.test', '/checkout')
    const q = new URL(url).searchParams
    expect(q.get('redirect_uri')).toBe('https://shop.test/next/auth/google/callback')
    expect(q.get('code_challenge_method')).toBe('S256')
    expect(q.get('state')).toBe(pending.state)
    expect(url).not.toContain(pending.verifier)
  })
  it('a right one is read', async () => {
    expect(await claims()).toEqual({
      sub: '42',
      email: 'buyer@gmail.com',
      sure: true,
      name: 'Олена',
    })
  })
  it('only Gmail and company domains count as sure', async () => {
    expect((await claims({ email: 'a@ukr.net' })).sure).toBe(false)
    expect((await claims({ email: 'a@firm.ua', hd: 'firm.ua' })).sure).toBe(true)
    expect((await claims({ email_verified: false })).sure).toBe(false)
  })
  it.each([
    ['another shop', { aud: 'other' }],
    ['another issuer', { iss: 'https://evil.test' }],
    ['another visit', { nonce: 'n2' }],
    ['an old one', { exp: 1000 }],
  ])('%s is refused', async (_, over) => {
    await expect(claims(over)).rejects.toThrow()
  })
  it('a stranger’s signature is refused', async () => {
    await expect(claims({}, stranger)).rejects.toThrow()
  })
})

type Doc = Record<string, unknown>
const shop = (users: Doc[]) => {
  const payload = {
    find: vi.fn(async ({ where }: { where: Record<string, { equals: unknown }> }) => {
      const [field, { equals }] = Object.entries(where)[0]
      return { docs: users.filter((u) => u[field] === equals) }
    }),
    count: vi.fn(async () => ({ totalDocs: users.length })),
    update: vi.fn(async ({ id, data }: { id: number; data: Doc }) =>
      Object.assign(
        users.find((u) => u.id === id)!,
        data,
      ),
    ),
    create: vi.fn(async ({ data }: { data: Doc }) => {
      const doc = { id: 99, ...data }
      users.push(doc)
      return doc
    }),
  }
  return payload
}
const who = { sub: '42', email: 'buyer@gmail.com', sure: true, name: 'Олена' }
const open = (p: ReturnType<typeof shop>, c = who) => accountFor(p as never, c)
const owner = { id: 1, email: 'owner@gmail.com', roles: ['admin'], _verified: true }

describe('whose account', () => {
  it('a new buyer: confirmed, only «Покупець», no letter', async () => {
    const p = shop([owner])
    expect(await open(p)).toMatchObject({ googleId: '42', roles: ['customer'], _verified: true })
    expect(p.create.mock.calls[0][0]).toMatchObject({ disableVerificationEmail: true })
  })
  it('a confirmed account is connected and keeps its password', async () => {
    const p = shop([{ id: 2, email: who.email, roles: ['customer'], _verified: true }])
    await open(p)
    expect(p.update.mock.calls[0][0].data).toEqual({ googleId: '42' })
  })
  it('an unconfirmed account loses the stranger’s password and sessions first', async () => {
    const p = shop([{ id: 2, email: who.email, roles: ['customer'], _verified: false }])
    await open(p)
    const { data } = p.update.mock.calls[0][0]
    expect(data).toMatchObject({ _verified: true, sessions: [], resetPasswordToken: null })
    expect(String(data.password).length).toBeGreaterThan(30)
    expect(linkGuestOrders).toHaveBeenCalledOnce()
  })
  it('a changed e-mail lets the Google account go, whoever changes it', () => {
    for (const req of [
      { payloadAPI: 'REST', user: { roles: ['customer'] }, context: {} },
      { payloadAPI: 'REST', user: { roles: ['admin'] }, context: {} },
      { payloadAPI: 'local', context: {} },
    ]) {
      const change = (email: string) =>
        reverifyNewEmail({
          data: { email },
          originalDoc: { email: 'old@gmail.com', googleId: '42' },
          operation: 'update',
          req,
        } as never) as Doc
      expect(change('victim@ukr.net').googleId).toBeNull()
      expect(change('OLD@gmail.com')).not.toHaveProperty('googleId')
    }
  })
  it('the Google id wins over the e-mail', async () => {
    const p = shop([
      { id: 2, email: 'new@x.test', googleId: '42', roles: ['customer'], _verified: true },
      { id: 3, email: who.email, roles: ['customer'], _verified: true },
    ])
    expect((await open(p)).id).toBe(2)
  })
  it.each([
    ['staff by e-mail', [{ id: 2, email: who.email, roles: ['manager'], _verified: true }], who],
    [
      'staff by id',
      [{ id: 2, email: 'x@x', googleId: '42', roles: ['admin'], _verified: true }],
      who,
    ],
    [
      'another Google account',
      [{ id: 2, email: who.email, googleId: '7', roles: ['customer'], _verified: true }],
      who,
    ],
    ['an e-mail Google isn’t sure of', [owner], { ...who, sure: false }],
    [
      'an unconfirmed new e-mail',
      [{ id: 2, email: 'n@x', googleId: '42', roles: ['customer'], _verified: false }],
      who,
    ],
    ['an empty shop', [], who],
  ])('%s is refused', async (_, users, c) => {
    const p = shop(users as Doc[])
    await expect(open(p, c)).rejects.toThrow()
    expect(p.update).not.toHaveBeenCalled()
    expect(p.create).not.toHaveBeenCalled()
  })
})
