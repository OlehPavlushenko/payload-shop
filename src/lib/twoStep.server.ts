// The second step of staff sign-in: after the password, a code from an app on the phone (lib/totp.server) or one of ten
// spare codes. Each staff member turns it on in their own profile (components/admin/TwoStep, collections/Users/endpoints).
// Kept in Payload's key-value table under two-step:<id>: the key encrypted with PAYLOAD_SECRET, the last used step, the
// spare codes as signatures. Not in the account itself: Payload writes the whole account back on every sign-in and
// token refresh, so one that began a moment earlier would bring old codes back or switch the second step off. One gate
// for every way to a login cookie by password: Payload runs `beforeLogin` in the sign-in and after a new password
// alike. A buyer's account never asks (Google sign-in refuses staff).
// Uses lib/http.server (tries), lib/sign.server, access/roles, Payload's kv and sendEmail.
import { randomInt } from 'node:crypto'
import {
  APIError,
  type CollectionAfterDeleteHook,
  type CollectionAfterOperationHook,
  type CollectionBeforeLoginHook,
  type CollectionBeforeOperationHook,
  type Payload,
} from 'payload'

import { isStaff } from '@/access/roles'
import { esc } from '@/lib/html'
import { rateAllowed, rateClear, rateHit } from '@/lib/http.server'
import { hmac } from '@/lib/sign.server'
import { matchStep } from '@/lib/totp.server'

export type TwoStep = { secret: string; at: string; step: number; spare: string[] }

const TRIES = 10
const WINDOW = 10 * 60_000
const DAY = 24 * 60 * 60_000
// No 0 / O, 1 / I / L: the codes are copied from paper
const SPARE_ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

const plain = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '')
const spareHash = (user: number, code: string) => hmac(`spare-code:${user}:${plain(code)}`)

/** Ten spare codes to show once, and what is kept of them. */
export function spareCodes(user: number) {
  const codes = Array.from({ length: 10 }, () =>
    Array.from({ length: 10 }, () => SPARE_ABC[randomInt(SPARE_ABC.length)])
      .join('')
      .replace(/^.{5}/, '$&-'),
  )
  return { codes, hashes: codes.map((c) => spareHash(user, c)) }
}

const keyOf = (id: number) => `two-step:${id}`

/** What an account has; null = off. */
export const twoStepOf = (payload: Payload, id: number) => payload.kv.get<TwoStep>(keyOf(id))

export const saveTwoStep = (payload: Payload, id: number, twoStep: TwoStep | null) =>
  twoStep ? payload.kv.set(keyOf(id), twoStep) : payload.kv.delete(keyOf(id))

/** Tells the account's owner by e-mail; a mail server that is down stops nothing. */
export const tellOwner = (payload: Payload, email: string, subject: string, text: string) =>
  payload
    .sendEmail({
      to: email,
      subject,
      html: `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#1c2a1d"><p>${esc(text)}</p></div>`,
    })
    .catch((err: unknown) => payload.logger.error({ err }, 'second step letter failed'))

// One check at a time per account: two sign-ins at once must not both spend one code
const queue = new Map<number, Promise<unknown>>()
function inTurn<T>(id: number, work: () => Promise<T>): Promise<T> {
  const run = (queue.get(id) ?? Promise.resolve()).then(work, work)
  const tail = run
    .catch(() => null)
    .then(() => {
      if (queue.get(id) === tail) queue.delete(id)
    })
  queue.set(id, tail)
  return run
}

/**
 * Whether the code fits; a fitting one is used up (`change` can add to what is saved with it). Only someone who knows
 * the password gets this far. The app's codes stop after ten wrong ones in ten minutes or fifty a day, from any number
 * of addresses; spare codes are too long to guess and are counted apart, so the owner still gets in with one.
 */
export const spendCode = (
  payload: Payload,
  id: number,
  code: string,
  change: (now: TwoStep) => TwoStep | null = (now) => now,
) =>
  inTurn(id, async () => {
    const has = await twoStepOf(payload, id)
    if (!has) return 'ok' as const
    const digits = code.replace(/\s/g, '')
    const spare = plain(code).length === 10
    const short = `two-step:${spare ? 'spare' : 'app'}:${id}`
    const day = `${short}:day`
    if (!rateAllowed(short, TRIES, WINDOW) || (!spare && !rateAllowed(day, 50, DAY)))
      return 'wait' as const
    let next: TwoStep | null = null
    if (spare) {
      const hash = spareHash(id, code)
      if (has.spare.includes(hash)) next = { ...has, spare: has.spare.filter((h) => h !== hash) }
    } else {
      const step = matchStep(payload.decrypt(has.secret), digits, has.step)
      if (step) next = { ...has, step }
    }
    if (!next) {
      rateHit(short, WINDOW)
      rateHit(day, DAY)
      return rateAllowed(short, TRIES, WINDOW) ? ('wrong' as const) : ('stopped' as const)
    }
    await saveTwoStep(payload, id, change(next))
    rateClear(short)
    rateClear(day)
    return 'ok' as const
  })

/** What to say about a code that didn't fit. */
export const CODE_REFUSED = {
  wait: 'Забагато неправильних кодів. Введіть запасний код або спробуйте за 10 хвилин.',
  stopped: 'Забагато неправильних кодів. Введіть запасний код або спробуйте за 10 хвилин.',
  wrong: 'Код не підходить. Дочекайтеся наступного й спробуйте ще раз.',
}

const stop = (message: string, status = 401) =>
  new APIError(message, status, { secondStep: true }, true)

/** «Користувачі» beforeOperation: remembers that the sign-in comes from «новий пароль». */
export const markReset: CollectionBeforeOperationHook = ({ args, operation, req }) => {
  // Set for every operation: a request with several must not carry the flag on to its sign-in
  req.context.newPassword = operation === 'resetPassword'
  return args
}

/** «Користувачі» beforeLogin: the password was right; an account with the second step also needs the code. */
export const askSecondStep: CollectionBeforeLoginHook = async ({ req, user }) => {
  if (!isStaff(user)) return user
  const id = Number(user.id)
  if (!(await twoStepOf(req.payload, id))) return user
  if (req.context.newPassword) {
    // The new password is saved; the letter alone must not open the admin (dropResetLogin)
    req.context.noLogin = true
    return user
  }
  const code = typeof req.data?.code === 'string' ? req.data.code.slice(0, 40) : ''
  if (!code.trim()) throw stop('Введіть код із застосунку. Працівники входять на сторінці /admin.')
  const r = await spendCode(req.payload, id, code)
  if (r === 'stopped')
    void tellOwner(
      req.payload,
      String(user.email),
      'Хтось намагається увійти у ваш акаунт',
      'Хтось ввів правильний пароль до адмінки магазину, але багато разів помилився з кодом. Якщо це були не ви, змініть пароль: на сторінці входу натисніть «Забули пароль?».',
    )
  if (r !== 'ok') throw stop(CODE_REFUSED[r], r === 'wrong' ? 401 : 429)
  return user
}

/** «Користувачі» afterOperation: a new password of such an account opens the sign-in page, not the admin. */
export const dropResetLogin: CollectionAfterOperationHook = ({ operation, req, result }) => {
  if (operation !== 'resetPassword' || !req.context.noLogin) return result
  req.user = null
  return { ...(result as object), token: '', user: null } as never
}

/** «Користувачі» afterDelete: a later account with the same number must not get this one's codes. */
export const forgetTwoStep: CollectionAfterDeleteHook = async ({ id, req }) => {
  await saveTwoStep(req.payload, Number(id), null)
}
