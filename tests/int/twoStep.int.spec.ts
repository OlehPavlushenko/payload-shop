// @vitest-environment node
// Integration test (vitest, `pnpm test:int`): the second step of staff sign-in — the codes equal the RFC 6238 examples,
// a used code never works twice, spare codes work once, guessing stops, the gate asks staff who turned it on and nobody
// else, one code opens one sign-in, a new password doesn't sign in past it. A stub database.
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { codeAt, matchStep, newSecret, SECRET_SHAPE, stepOf } from '@/lib/totp.server'
import {
  askSecondStep,
  dropResetLogin,
  spareCodes,
  spendCode,
  type TwoStep,
} from '@/lib/twoStep.server'

// «12345678901234567890» in base32: the key of the RFC's examples
const RFC = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'

describe('codes', () => {
  it('are the RFC 6238 ones (last six digits)', () => {
    for (const [sec, code] of [
      [59, '287082'],
      [1111111109, '081804'],
      [1234567890, '005924'],
      [20000000000, '353130'],
    ] as const)
      expect(codeAt(RFC, stepOf(sec * 1000))).toBe(code)
  })
  it('fit one step around now and only after the last used one', () => {
    const now = 1_700_000_000_000
    const s = stepOf(now)
    expect(matchStep(RFC, codeAt(RFC, s - 1), 0, now)).toBe(s - 1)
    expect(matchStep(RFC, codeAt(RFC, s + 2), 0, now)).toBeNull()
    expect(matchStep(RFC, codeAt(RFC, s), s, now)).toBeNull()
    expect(matchStep(RFC, 'abcdef', 0, now)).toBeNull()
  })
  it('a new key has the shape the app reads', () => {
    expect(newSecret()).toMatch(SECRET_SHAPE)
    expect(newSecret()).not.toBe(newSecret())
  })
})

let kept: TwoStep | null
const pause = () => new Promise((r) => setTimeout(r, 1))
const payload = {
  decrypt: (s: string) => s.slice(1),
  sendEmail: vi.fn(async () => null),
  kv: {
    get: async () => (await pause(), kept),
    set: async (_: string, v: TwoStep) => {
      await pause()
      kept = v
    },
    delete: async () => {
      kept = null
    },
  },
}
const P = payload as never
let id = 100
let codes: string[]
beforeEach(() => {
  vi.stubEnv('PAYLOAD_SECRET', 'test-secret')
  id++
  const spare = spareCodes(id)
  codes = spare.codes
  kept = { secret: `!${RFC}`, at: '', step: 0, spare: spare.hashes }
  payload.sendEmail.mockClear()
})
const right = () => codeAt(RFC, stepOf(Date.now()))
const gate = (data: object, user: object = { roles: ['admin'] }, context: object = {}) =>
  askSecondStep({ req: { payload, data, context }, user: { id, ...user } } as never)

describe('spendCode', () => {
  it('uses a code up', async () => {
    const code = right()
    expect(await spendCode(P, id, code)).toBe('ok')
    expect(await spendCode(P, id, code)).toBe('wrong')
  })
  it('takes each spare code once, typed any way', async () => {
    expect(codes).toHaveLength(10)
    const typed = codes[3]!.toLowerCase().replace('-', ' ')
    expect(await spendCode(P, id, typed)).toBe('ok')
    expect(kept!.spare).toHaveLength(9)
    expect(await spendCode(P, id, typed)).toBe('wrong')
  })
  it('gives one code to one of two sign-ins at once', async () => {
    const code = right()
    const both = await Promise.all([spendCode(P, id, code), spendCode(P, id, code)])
    expect(both.sort()).toEqual(['ok', 'wrong'])
  })
  it('stops guessing after ten wrong codes; a spare one still opens', async () => {
    for (let i = 0; i < 9; i++) expect(await spendCode(P, id, '12')).toBe('wrong')
    expect(await spendCode(P, id, '12')).toBe('stopped')
    expect(await spendCode(P, id, right())).toBe('wait')
    expect(await spendCode(P, id, codes[0]!)).toBe('ok')
  })
})

describe('the sign-in gate', () => {
  it('asks staff who turned it on', async () => {
    await expect(gate({})).rejects.toMatchObject({ status: 401, data: { secondStep: true } })
    await expect(gate({ code: { $ne: 1 } })).rejects.toMatchObject({ status: 401 })
    await expect(gate({ code: 'AAAAA-AAAAA' })).rejects.toMatchObject({ status: 401 })
    await expect(gate({ code: right() })).resolves.toBeTruthy()
  })
  it('lets buyers and staff without it in', async () => {
    await expect(gate({}, { roles: ['customer'] })).resolves.toBeTruthy()
    kept = null
    await expect(gate({})).resolves.toBeTruthy()
  })
  it('a new password signs nobody in past it', async () => {
    const context: Record<string, unknown> = { newPassword: true }
    await gate({}, { roles: ['admin'] }, context)
    const req = { context, user: { id } }
    const args = { operation: 'resetPassword', req, result: { token: 'jwt', user: { id } } }
    expect(dropResetLogin(args as never)).toMatchObject({ token: '', user: null })
    expect(req.user).toBeNull()
  })
})
