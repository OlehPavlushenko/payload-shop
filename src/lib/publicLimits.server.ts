// Limits on what anyone may ask Payload's own REST / GraphQL for (our routes have theirs): signing in, creating an
// account, the reset letter, site messages and carts — so nobody guesses passwords, floods strangers with letters
// from the shop or fills the database. The shop's own code (Local API without the visitor's req) and staff are free. A password
// is at least 8 characters for everyone (the forms ask the same). Hooks added by plugins/publicLimits.
// Uses lib/http.server (counters in memory), access/roles.
import { APIError, type CollectionBeforeOperationHook, type PayloadRequest } from 'payload'

import { isStaff } from '@/access/roles'
import { ipOf, rateAllowed, rateClear, rateHit, rateLimit } from '@/lib/http.server'

const MIN = 60_000
export const PASSWORD_MIN = 8
/** The longest site message, all fields together (characters of its JSON). */
const MESSAGE_MAX = 20_000

const refuse = (message: string, status = 429) => new APIError(message, status, null, true)
const outside = (req: PayloadRequest) => req.payloadAPI !== 'local' && !!req.headers
const loginKeys = (req: PayloadRequest, email: unknown) => {
  const ip = ipOf(req as { headers: Headers })
  return [
    `login:${ip}`,
    `login:${ip}:${String(email ?? '')
      .trim()
      .toLowerCase()
      .slice(0, 200)}`,
  ] as const
}

/** «Користувачі»: wrong passwords per address (all accounts / one account), new accounts, reset letters. */
export const limitAccounts: CollectionBeforeOperationHook = ({ args, operation, req }) => {
  if (!outside(req)) return args
  const data = (args as { data?: { email?: unknown; password?: unknown } }).data
  const ip = ipOf(req as { headers: Headers })
  if (operation === 'login') {
    const [all, one] = loginKeys(req, data?.email)
    // Far fewer tries than Payload's lock (auth.maxLoginAttempts), which counts without a time window
    if (!rateAllowed(all, 30, 10 * MIN) || !rateAllowed(one, 6, 10 * MIN))
      throw refuse('Забагато спроб входу. Спробуйте за 10 хвилин.')
    rateHit(all, 10 * MIN)
    rateHit(one, 10 * MIN)
    return args
  }
  if (operation === 'create' && !isStaff(req.user) && !rateLimit(`register:${ip}`, 10, 60 * MIN))
    throw refuse('Забагато реєстрацій. Спробуйте за годину.')
  if (operation === 'forgotPassword' && !rateLimit(`forgot:${ip}`, 10, 60 * MIN))
    throw refuse('Забагато листів. Спробуйте за годину.')
  if (typeof data?.password === 'string' && data.password && data.password.length < PASSWORD_MIN)
    throw refuse(`Пароль — щонайменше ${PASSWORD_MIN} символів.`, 400)
  return args
}

/** A right password forgets the tries before it (staff signing in many times a day are never stopped). */
export const forgetLoginTries = ({
  req,
  user,
}: {
  req: PayloadRequest
  user: { email?: unknown }
}) => {
  if (!outside(req)) return
  const [all, one] = loginKeys(req, user?.email)
  rateClear(one)
  // Only this login leaves the shared count: signing into one's own account must not reset the tries at others
  rateClear(all, true)
}

/** «Повідомлення з сайту»: each one reaches the managers' Telegram. */
export const limitMessages: CollectionBeforeOperationHook = ({ args, operation, req }) => {
  if (operation !== 'create' || !outside(req) || isStaff(req.user)) return args
  const data = (args as { data?: { submissionData?: unknown } }).data
  if (JSON.stringify(data?.submissionData ?? '').length > MESSAGE_MAX)
    throw refuse('Повідомлення задовге.', 400)
  if (!rateLimit(`form:${ipOf(req as { headers: Headers })}`, 8, 10 * MIN))
    throw refuse('Забагато повідомлень. Спробуйте за 10 хвилин.')
  return args
}

/** «Кошики»: a visitor makes one, not thousands. */
export const limitCarts: CollectionBeforeOperationHook = ({ args, operation, req }) => {
  if (operation !== 'create' || !outside(req) || isStaff(req.user)) return args
  if (!rateLimit(`cart:${ipOf(req as { headers: Headers })}`, 200, 10 * MIN))
    throw refuse('Забагато запитів. Спробуйте за кілька хвилин.')
  return args
}
