// Tests for lib/publicLimits.server: how many times one address may try passwords, register, ask for a reset letter
// and write a site message through Payload's REST; staff and the shop's own code (Local API) are not limited. Uses vitest.
import { describe, expect, it } from 'vitest'

import { isPatternCode } from '@/lib/discount'
import { ipOf } from '@/lib/http.server'
import { forgetLoginTries, limitAccounts, limitMessages } from '@/lib/publicLimits.server'

let n = 0
const req = (over: object = {}) =>
  ({
    payloadAPI: 'REST',
    headers: new Headers({ 'x-forwarded-for': `10.9.0.${++n}` }),
    ...over,
  }) as never
const run = (hook: unknown, operation: string, r: unknown, data: object = {}) =>
  (hook as (a: object) => unknown)({ args: { data }, operation, req: r })
const times = (k: number, f: () => unknown) => Array.from({ length: k }, f)

describe('public limits', () => {
  it('six tries per account from one address, then a wait; another account still may', () => {
    const r = req()
    times(6, () => run(limitAccounts, 'login', r, { email: 'a@x.test', password: 'wrong-one' }))
    expect(() => run(limitAccounts, 'login', r, { email: 'A@x.test ', password: 'wrong' })).toThrow(
      /Забагато спроб/,
    )
    expect(() => run(limitAccounts, 'login', r, { email: 'b@x.test', password: 'q' })).not.toThrow()
  })

  it('thirty tries over many accounts from one address', () => {
    const r = req()
    let i = 0
    times(30, () => run(limitAccounts, 'login', r, { email: `${i++}@x.test` }))
    expect(() => run(limitAccounts, 'login', r, { email: 'new@x.test' })).toThrow(/Забагато/)
  })

  it('a right password forgets the tries before it', () => {
    const r = req()
    const login = () => run(limitAccounts, 'login', r, { email: 'c@x.test' })
    times(5, login)
    forgetLoginTries({ req: r, user: { email: 'c@x.test' } })
    expect(() => times(6, login)).not.toThrow()
  })

  it('one’s own login does not reset the tries at other accounts', () => {
    const r = req()
    let i = 0
    times(29, () => run(limitAccounts, 'login', r, { email: `v${i++}@x.test` }))
    run(limitAccounts, 'login', r, { email: 'own@x.test' })
    forgetLoginTries({ req: r, user: { email: 'own@x.test' } })
    run(limitAccounts, 'login', r, { email: 'v29@x.test' })
    expect(() => run(limitAccounts, 'login', r, { email: 'v30@x.test' })).toThrow(/Забагато/)
  })

  it('addresses of one IPv6 network count as one visitor', () => {
    const at = (ip: string) => ipOf({ headers: new Headers({ 'x-forwarded-for': ip }) })
    expect(at('2a01:4f8:1:2:aaaa::1')).toBe(at('2a01:04f8:0001:0002:bbbb:1:2:3'))
    expect(at('2a01:4f8:1:3::1')).not.toBe(at('2a01:4f8:1:2::1'))
    expect(at('2a01::5')).toBe('2a01:0:0:0::/64')
    expect(at('::ffff:10.1.2.3')).toBe('10.1.2.3')
    expect(at('10.1.2.3')).toBe('10.1.2.3')
  })

  it('new accounts and reset letters: ten an hour; short passwords are refused', () => {
    const r = req()
    times(10, () => run(limitAccounts, 'create', r, { password: 'long-enough' }))
    expect(() => run(limitAccounts, 'create', r)).toThrow(/реєстрацій/)
    times(10, () => run(limitAccounts, 'forgotPassword', r))
    expect(() => run(limitAccounts, 'forgotPassword', r)).toThrow(/листів/)
    expect(() => run(limitAccounts, 'update', req(), { password: '1234567' })).toThrow(/8 символів/)
  })

  it('the pattern of buyers’ own codes is not a code itself', () => {
    expect(isPatternCode(' repeat ', ['REPEAT', null])).toBe(true)
    expect(isPatternCode('PRIVIT10', ['REPEAT', '', undefined])).toBe(false)
  })

  it('site messages: eight in ten minutes and not too long; staff and the server are free', () => {
    const r = req()
    times(8, () => run(limitMessages, 'create', r, { submissionData: [] }))
    expect(() => run(limitMessages, 'create', r)).toThrow(/Забагато/)
    const long = { submissionData: [{ field: 'a', value: 'x'.repeat(30_000) }] }
    expect(() => run(limitMessages, 'create', req(), long)).toThrow(/задовге/)
    const staff = req({ user: { roles: ['manager'] } })
    const server = req({ payloadAPI: 'local' })
    expect(() => times(30, () => run(limitMessages, 'create', staff))).not.toThrow()
    expect(() => times(30, () => run(limitMessages, 'create', server))).not.toThrow()
  })
})
