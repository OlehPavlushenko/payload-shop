// «Скоро відкриття» access tokens, shared by src/proxy.ts and the /next/store-access routes. Web Crypto only (works
// in the proxy and in route handlers). The password's «version» = HMAC(PAYLOAD_SECRET, password) cut short: it
// changes when the admin changes the password, so old cookies stop working. The cookie `bh-preview` =
// HMAC(PAYLOAD_SECRET, 'preview:' + version) — it can't be made without the secret, and it never holds the password.
export const PREVIEW_COOKIE = 'bh-preview'
export const PREVIEW_MAX_AGE = 60 * 60 * 24 * 30 // 30 days

const enc = new TextEncoder()
let keyPromise: Promise<CryptoKey> | null = null

function key() {
  keyPromise ??= crypto.subtle.importKey(
    'raw',
    enc.encode(process.env.PAYLOAD_SECRET || 'dev-secret'),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  return keyPromise
}

async function hmac(text: string) {
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', await key(), enc.encode(text)))
  let hex = ''
  for (const b of sig) hex += b.toString(16).padStart(2, '0')
  return hex
}

/** The password's version (safe to share: says nothing about the password without the secret). */
export async function passwordVersion(password: string | null | undefined) {
  return (await hmac(`password:${password ?? ''}`)).slice(0, 16)
}

/** The cookie value that opens the shop for this password version. */
export async function previewToken(version: string) {
  return hmac(`preview:${version}`)
}

/** Constant-time compare for equal-length hex strings (Web Crypto has no timingSafeEqual). */
export function sameToken(a: string | undefined, b: string) {
  if (!a || a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

/** The Set-Cookie header that opens the shop in this browser (Secure in production, behind HTTPS). */
export async function previewCookie(version: string) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  return `${PREVIEW_COOKIE}=${await previewToken(version)}; Path=/; Max-Age=${PREVIEW_MAX_AGE}; HttpOnly; SameSite=Lax${secure}`
}
