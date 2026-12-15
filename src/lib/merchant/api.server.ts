// Google Merchant API client (merchantapi.googleapis.com, products_v1 / datasources_v1 / accounts_v1) with the shop's
// service account: its key from GOOGLE_SERVICE_ACCOUNT_FILE (path to the JSON key) or GOOGLE_SERVICE_ACCOUNT_JSON (the
// JSON itself) — server only, never sent anywhere but Google's token endpoint as a signed JWT. A service account works
// for the shop's OWN Merchant Center (added there as a user with Admin access); one Google Cloud project per shop,
// registered once (scripts/merchant-register.ts). Errors come back as Ukrainian messages for the admin. Blocked by
// OUTBOUND_OFF (lib/notify.server). Uses node:crypto and fetch.
import { createSign } from 'node:crypto'
import { readFileSync } from 'node:fs'

import { logBlocked, outboundOff } from '@/lib/notify.server'

const BASE = 'https://merchantapi.googleapis.com'
const SCOPE = 'https://www.googleapis.com/auth/content'

type ServiceKey = { client_email: string; private_key: string; project_id?: string }

let keyCache: ServiceKey | null | undefined
export function serviceKey(): ServiceKey | null {
  if (keyCache !== undefined) return keyCache
  try {
    const file = process.env.GOOGLE_SERVICE_ACCOUNT_FILE?.trim()
    const raw = file ? readFileSync(file, 'utf8') : process.env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim()
    const k = raw ? (JSON.parse(raw) as ServiceKey) : null
    keyCache = k?.client_email && k.private_key ? k : null
  } catch {
    keyCache = null
  }
  return keyCache
}

/** The service account's address (public: the owner adds it as a user in Merchant Center). */
export const serviceEmail = () => serviceKey()?.client_email ?? null

const b64url = (v: string | Buffer) => Buffer.from(v).toString('base64url')

let tokenCache: { token: string; until: number } | null = null
async function accessToken(): Promise<string> {
  if (tokenCache && tokenCache.until > Date.now() + 60_000) return tokenCache.token
  const key = serviceKey()
  if (!key)
    throw new MerchantError(
      'Ключ сервісного акаунта Google не задано на сервері (GOOGLE_SERVICE_ACCOUNT_FILE).',
    )
  const now = Math.floor(Date.now() / 1000)
  const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
  const claims = b64url(
    JSON.stringify({
      iss: key.client_email,
      scope: SCOPE,
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    }),
  )
  const signature = createSign('RSA-SHA256')
    .update(`${head}.${claims}`)
    .sign(key.private_key)
    .toString('base64url')
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${head}.${claims}.${signature}`,
    }),
    signal: AbortSignal.timeout(20_000),
  })
  const j = (await r.json().catch(() => ({}))) as {
    access_token?: string
    expires_in?: number
    error_description?: string
  }
  if (!r.ok || !j.access_token)
    throw new MerchantError(
      `Google не видав доступ сервісному акаунту: ${j.error_description ?? r.status}`,
    )
  tokenCache = { token: j.access_token, until: Date.now() + (j.expires_in ?? 3600) * 1000 }
  return j.access_token
}

export class MerchantError extends Error {
  status?: number
  constructor(message: string, status?: number) {
    super(message)
    this.status = status
  }
}

/** Google's answer → a message the owner can act on. */
function explain(status: number, message: string): string {
  if (status === 401 && /regist/i.test(message))
    return 'Проект Google Cloud ще не зареєстровано в Merchant API (scripts/merchant-register.ts, один раз).'
  if (status === 401) return 'Google не прийняв ключ сервісного акаунта.'
  if (status === 403)
    return 'Немає доступу до цього Merchant Center: додайте адресу сервісного акаунта в Merchant Center → Люди з доступом «Адміністратор».'
  if (status === 404) return 'Такого Merchant Center не знайдено — перевірте ідентифікатор.'
  if (status === 429)
    return 'Google просить зачекати (забагато запитів). Спробуйте за кілька хвилин.'
  return `Google відповів ${status}: ${message}`
}

export async function merchantApi<T = Record<string, unknown>>(
  method: 'GET' | 'POST' | 'DELETE' | 'PATCH',
  path: string,
  body?: unknown,
): Promise<T> {
  if (outboundOff()) {
    logBlocked(`merchant ${method} ${path.split('?')[0]}`)
    throw new MerchantError('Зовнішні запити вимкнено (OUTBOUND_OFF).')
  }
  const r = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${await accessToken()}`,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(30_000),
  })
  const text = await r.text()
  const j = text ? (JSON.parse(text) as Record<string, unknown>) : {}
  if (!r.ok) {
    const msg = String((j.error as { message?: string } | undefined)?.message ?? r.statusText)
    throw new MerchantError(explain(r.status, msg), r.status)
  }
  return j as T
}

export const accountPath = (merchantId: string) => `accounts/${merchantId}`
