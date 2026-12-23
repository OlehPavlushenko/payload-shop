// «Увійти через Google» for buyers (server only): the authorization-code flow with PKCE, and whose account it opens.
// On when GOOGLE_LOGIN_CLIENT_ID and GOOGLE_LOGIN_CLIENT_SECRET are set (deploy/README), never on the guest copy.
// - startGoogle(): the address at Google and the one-time secrets (state, nonce, verifier) kept in a short cookie;
// - googleClaims(): the code for an id_token, its signature, issuer, audience, time and nonce checked (jose, Google's keys);
// - accountFor(): by Google's own id («sub») first; else by e-mail, only when Google is sure of it (Gmail or a company
//   domain it runs) — an unconfirmed account on that e-mail may be a stranger's, so its password and sessions go
//   first; else a new buyer. Staff never sign in this way;
// - loginCookie(): a session made by Payload's own functions, the same as after a password.
// Routes: app/(app)/next/auth/google. Rules: .claude/skills/security §1.
import { createHash, randomBytes } from 'node:crypto'
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose'
import { getFieldsToSign, jwtSign, type Payload } from 'payload'
import { addSessionToUser, generatePayloadCookie } from 'payload/shared'

import { isStaff } from '@/access/roles'
import { guestMode } from '@/lib/guest'
import { linkGuestOrders } from '@/lib/linkGuestOrders.server'
import type { User } from '@/payload-types'

const creds = () => ({
  id: process.env.GOOGLE_LOGIN_CLIENT_ID?.trim() ?? '',
  secret: process.env.GOOGLE_LOGIN_CLIENT_SECRET?.trim() ?? '',
})
export const googleLoginOn = () => !!creds().id && !!creds().secret && !guestMode()

export const GOOGLE_CALLBACK = '/next/auth/google/callback'
const KEYS = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'))

export type Pending = { state: string; nonce: string; verifier: string; back: string }
export type Claims = { sub: string; email: string; sure: boolean; name: string }
/** A refusal the buyer reads on the login page. */
export class GoogleRefusal extends Error {}

const random = () => randomBytes(32).toString('base64url')

export function startGoogle(origin: string, back: string): { url: string; pending: Pending } {
  const pending = { state: random(), nonce: random(), verifier: random(), back }
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  url.search = new URLSearchParams({
    client_id: creds().id,
    redirect_uri: origin + GOOGLE_CALLBACK,
    response_type: 'code',
    scope: 'openid email profile',
    state: pending.state,
    nonce: pending.nonce,
    code_challenge: createHash('sha256').update(pending.verifier).digest('base64url'),
    code_challenge_method: 'S256',
    prompt: 'select_account',
  }).toString()
  return { url: url.toString(), pending }
}

/** Who Google says it is. Throws when the answer isn't Google's, isn't for this shop or isn't for this visit. */
export async function googleClaims(
  code: string,
  pending: Pick<Pending, 'nonce' | 'verifier'>,
  origin: string,
  keys: JWTVerifyGetKey = KEYS,
): Promise<Claims> {
  const { id, secret } = creds()
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: id,
      client_secret: secret,
      redirect_uri: origin + GOOGLE_CALLBACK,
      grant_type: 'authorization_code',
      code_verifier: pending.verifier,
    }),
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
  })
  const answer = (await r.json().catch(() => ({}))) as { id_token?: string; error?: string }
  if (!r.ok || !answer.id_token)
    throw new Error(`google token: ${r.status} ${String(answer.error ?? '').slice(0, 80)}`)
  const { payload: c } = await jwtVerify(answer.id_token, keys, {
    issuer: ['https://accounts.google.com', 'accounts.google.com'],
    audience: id,
    algorithms: ['RS256'],
    clockTolerance: 30,
    requiredClaims: ['sub', 'exp', 'nonce'],
  })
  if (c.nonce !== pending.nonce) throw new Error('google: another visit’s nonce')
  const email = typeof c.email === 'string' ? c.email.trim().toLowerCase() : ''
  return {
    sub: String(c.sub),
    email,
    // Google vouches for who holds the address now only at Gmail and at domains it runs (hd); others may have changed hands
    sure: c.email_verified === true && (/@(gmail|googlemail)\.com$/.test(email) || !!c.hd),
    name: typeof c.name === 'string' ? c.name.trim().slice(0, 80) : '',
  }
}

const STAFF = 'Працівники магазину входять за поштою й паролем.'

export async function accountFor(payload: Payload, c: Claims): Promise<User> {
  const one = async (where: object) =>
    (
      await payload.find({
        collection: 'users',
        where: where as never,
        limit: 1,
        depth: 0,
        overrideAccess: true,
        showHiddenFields: true,
      })
    ).docs[0] as User | undefined

  const known = await one({ googleId: { equals: c.sub } })
  if (known) {
    if (isStaff(known)) throw new GoogleRefusal(STAFF)
    // Its e-mail was changed and isn't confirmed yet
    if (!known._verified)
      throw new GoogleRefusal('Спершу підтвердіть нову пошту: ми надіслали на неї лист.')
    return known
  }
  if (!c.email || !c.sure)
    throw new GoogleRefusal('Для цієї пошти увійдіть або зареєструйтеся з паролем.')

  const mine = await one({ email: { equals: c.email } })
  if (mine) {
    if (isStaff(mine)) throw new GoogleRefusal(STAFF)
    if (mine.googleId && mine._verified)
      throw new GoogleRefusal(
        'До цього кабінету підключено інший акаунт Google. Увійдіть з паролем.',
      )
    const strangers = !mine._verified
    const user = (await payload.update({
      collection: 'users',
      id: mine.id,
      depth: 0,
      overrideAccess: true,
      data: {
        googleId: c.sub,
        ...(strangers
          ? {
              name: c.name,
              password: random(),
              _verified: true,
              _verificationToken: null,
              resetPasswordToken: null,
              resetPasswordExpiration: null,
              sessions: [],
            }
          : {}),
      } as never,
    })) as User
    if (strangers) await linkGuestOrders(payload, user)
    return user
  }

  // The first account of an empty shop becomes its owner (ensureFirstUserIsAdmin): never one from here
  const { totalDocs } = await payload.count({ collection: 'users', overrideAccess: true })
  if (!totalDocs) throw new GoogleRefusal(STAFF)
  const user = (await payload.create({
    collection: 'users',
    depth: 0,
    overrideAccess: true,
    disableVerificationEmail: true,
    data: {
      email: c.email,
      name: c.name,
      roles: ['customer'],
      googleId: c.sub,
      password: random(),
      _verified: true,
    } as never,
  })) as User
  await linkGuestOrders(payload, user)
  return user
}

/** Signs the buyer in: the Set-Cookie value of a new Payload session. Payload's lock after wrong passwords isn't asked:
 * it guards the password, and none is typed here. */
export async function loginCookie(payload: Payload, id: number): Promise<string> {
  const { config } = payload.collections.users
  const user = (await payload.db.findOne({
    collection: 'users',
    where: { id: { equals: id } },
  })) as never as User & { collection: 'users' }
  user.collection = 'users'
  const { sid } = await addSessionToUser({
    collectionConfig: config,
    payload,
    req: undefined as never,
    user: user as never,
  })
  const { token } = await jwtSign({
    fieldsToSign: getFieldsToSign({
      collectionConfig: config,
      email: user.email,
      sid,
      user: user as never,
    }),
    secret: payload.secret,
    tokenExpiration: config.auth.tokenExpiration,
  })
  return generatePayloadCookie({
    collectionAuthConfig: config.auth,
    cookiePrefix: payload.config.cookiePrefix,
    token,
  })
}
