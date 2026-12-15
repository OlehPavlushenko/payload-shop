// The shop's signatures from PAYLOAD_SECRET — signed buyer links (subscription, reorder, review, Telegram start
// codes, product watch, manager e-mail confirm) and secret-derived keys (spin draw, IndexNow, preview). One place, so
// a missing secret throws instead of signing with an empty key (anyone could forge the links then). The strings each
// caller signs stay as they were: changing one would break links already sent. Server only: node:crypto.
import { createHash, createHmac } from 'node:crypto'

/** PAYLOAD_SECRET, or an error when it is empty. */
export function shopSecret(): string {
  const secret = process.env.PAYLOAD_SECRET
  if (!secret) throw new Error('PAYLOAD_SECRET is empty: signed links would be forgeable')
  return secret
}

/** HMAC-SHA256 of `data` with the shop secret (callers cut it to their link length). */
export const hmac = (data: string, encoding: 'hex' | 'base64url' = 'base64url') =>
  createHmac('sha256', shopSecret()).update(data).digest(encoding)

/** SHA-256 of `<secret>:<purpose>` — a key only this shop can derive (IndexNow key, spin seed). */
export const secretHash = (purpose: string) =>
  createHash('sha256').update(`${shopSecret()}:${purpose}`)
