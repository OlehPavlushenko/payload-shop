// One-time codes of an authenticator app (TOTP, RFC 6238: SHA-1, 6 digits, a new code every 30 seconds — what Google
// Authenticator, Microsoft Authenticator, 1Password and the like expect) for the second step of staff sign-in
// (lib/twoStep.server). Pure rules, tested with the RFC's own examples in tests/int/twoStep. Server only: node:crypto.
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'

const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
const STEP = 30_000
/** What newSecret() makes: 20 random bytes in base32. */
export const SECRET_SHAPE = /^[A-Z2-7]{32}$/

/** A new key for the app: 160 random bits, base32. */
export const newSecret = () =>
  Array.from(randomBytes(20), (b) => b.toString(2).padStart(8, '0'))
    .join('')
    .match(/.{5}/g)!
    .map((five) => ABC[parseInt(five, 2)])
    .join('')

const bytesOf = (secret: string) =>
  Buffer.from(
    (
      Array.from(secret, (c) => ABC.indexOf(c).toString(2).padStart(5, '0'))
        .join('')
        .match(/.{8}/g) ?? []
    ).map((eight) => parseInt(eight, 2)),
  )

/** The number of the 30-second step a moment belongs to. */
export const stepOf = (ms: number) => Math.floor(ms / STEP)

/** The six digits of a step. */
export function codeAt(secret: string, step: number): string {
  const count = Buffer.alloc(8)
  count.writeBigUInt64BE(BigInt(step))
  const mac = createHmac('sha1', bytesOf(secret)).update(count).digest()
  const at = mac[mac.length - 1]! & 15
  return String((mac.readUInt32BE(at) & 0x7fffffff) % 1_000_000).padStart(6, '0')
}

/**
 * The step whose code was typed (now, or one step earlier / later: phones' clocks drift), or null. Steps up to `after`
 * don't count, so a code someone has seen being typed can't be used again.
 */
export function matchStep(secret: string, code: string, after = 0, now = Date.now()) {
  if (!/^\d{6}$/.test(code)) return null
  const current = stepOf(now)
  for (const step of [current, current - 1, current + 1])
    if (step > after && timingSafeEqual(Buffer.from(codeAt(secret, step)), Buffer.from(code)))
      return step
  return null
}
