// Shared parts of the server-side conversions (lib/ads/server: GA4 and Meta; lib/ads/tiktok.server: TikTok): what is
// kept from the browser on the order (AdContext), the settings' shape, the order's lines, hashing and phone digits.
import { createHash } from 'node:crypto'

import { digits, phone380 } from '@/lib/phone'
import type { Order } from '@/payload-types'

export type AdContext = {
  consent?: { analytics: boolean; marketing: boolean }
  gaClientId?: string
  gaSessionId?: string
  fbp?: string
  fbc?: string
  ttp?: string
  ttclid?: string
  gclid?: string
  ip?: string
  ua?: string
  page?: string
  sent?: { ga4?: string; meta?: string; tiktok?: string }
}

export type Settings = {
  ga4?: { measurementId?: string | null; apiSecret?: string | null } | null
  googleAds?: { conversionId?: string | null; purchaseLabel?: string | null } | null
  meta?: { pixelId?: string | null; accessToken?: string | null; testCode?: string | null } | null
  tiktok?: { pixelId?: string | null; accessToken?: string | null; testCode?: string | null } | null
  serverGtm?: { url?: string | null } | null
  stats?: Stats | null
}
export type Stat = { sent: number; failed: number; lastAt?: string; lastError?: string | null }
export type Stats = { ga4?: Stat; meta?: Stat; tiktok?: Stat }
export const clean = (s?: string | null) => (s ?? '').trim()

export const sha = (s: string) => createHash('sha256').update(s).digest('hex')
/** 380XXXXXXXXX for a Ukrainian number, else the digits as typed (a foreign buyer) */
export const phoneDigits = (p?: string | null) => phone380(p) ?? digits(p)

type Line = {
  product: number
  variant: number | null
  title: string
  options?: string
  price: number
  quantity: number
  total?: number
  gift?: boolean
}
export const linesOf = (order: Order) =>
  ((order.lines as Line[] | null) ?? []).filter((l) => l && l.quantity > 0)
export const itemId = (l: Line) => (l.variant ? `${l.product}-${l.variant}` : String(l.product))
export const uah = (kop: number) => Math.round(kop) / 100
