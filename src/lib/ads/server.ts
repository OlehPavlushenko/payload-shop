// Server-side conversions (app «ads», global ad-tracking): the purchase goes to Google Analytics 4 (Measurement
// Protocol) and Meta (Conversions API) from the shop's server, so an ad blocker, Safari / iOS limits or a closed
// tab don't lose it. At checkout adContextOf() keeps what the browser had — the cookie choice, GA's client id, Meta's
// _fbp / _fbc, the IP and the browser line — in the order's hidden `ads` field; sendPurchase() runs when the order
// counts as a sale (cash / transfer: placed; card: paid) and only for what the buyer agreed to (GA4: «analytics»,
// Meta: «marketing»). Meta dedupes it with the browser pixel's Purchase by event_id «purchase-<number>», GA4 by
// transaction_id. Each order is sent once (ads.sent); after sending, the IP and browser line are dropped.
// Contacts go to Meta only hashed (SHA-256). OUTBOUND_OFF=1 blocks the calls (smoke tests). Also adState()
// for the admin panel and sendTest(). Uses node:crypto and fetch; read by app/(app)/next/checkout and settle.server.
import { createHash, randomInt } from 'node:crypto'
import type { Payload } from 'payload'

import { featureOn } from '@/lib/features'
import { logBlocked, outboundOff } from '@/lib/notify.server'
import { digits, phone380 } from '@/lib/phone'
import type { Order } from '@/payload-types'

export type AdContext = {
  consent?: { analytics: boolean; marketing: boolean }
  gaClientId?: string
  gaSessionId?: string
  fbp?: string
  fbc?: string
  gclid?: string
  ip?: string
  ua?: string
  page?: string
  sent?: { ga4?: string; meta?: string }
}

type Settings = {
  ga4?: { measurementId?: string | null; apiSecret?: string | null } | null
  googleAds?: { conversionId?: string | null; purchaseLabel?: string | null } | null
  meta?: { pixelId?: string | null; accessToken?: string | null; testCode?: string | null } | null
  serverGtm?: { url?: string | null } | null
  stats?: Stats | null
}
type Stat = { sent: number; failed: number; lastAt?: string; lastError?: string | null }
type Stats = { ga4?: Stat; meta?: Stat }

const META_API = 'https://graph.facebook.com/v21.0'
const GA_API = 'https://www.google-analytics.com'

const clean = (s?: string | null) => (s ?? '').trim()

function cookieMap(header: string | null) {
  const out = new Map<string, string>()
  for (const part of (header ?? '').split(';')) {
    const i = part.indexOf('=')
    if (i > 0) out.set(part.slice(0, i).trim(), decodeURIComponent(part.slice(i + 1).trim()))
  }
  return out
}

/** What the browser had at checkout, kept on the order until the purchase is sent. `fbclid` from the visit's ad
 * click (lib/attribution) makes _fbc when the pixel's own cookie is missing. */
export function adContextOf(
  headers: Headers,
  extra: { fbclid?: string; gclid?: string; page?: string } = {},
): AdContext {
  const c = cookieMap(headers.get('cookie'))
  const flags = new Map(
    (c.get('cookie_consent') ?? '').split(',').map((p) => p.split(':') as [string, string]),
  )
  // _ga = GA1.1.<random>.<seconds> → client id «<random>.<seconds>»; _ga_<stream> = GS1.1.<session>.… / GS2.1.s<session>$…
  const ga = c.get('_ga')?.split('.').slice(-2).join('.')
  const gs = [...c.entries()].find(([k]) => /^_ga_[A-Z0-9]+$/.test(k))?.[1]
  const session = gs?.match(/^GS1\.\d\.(\d+)/)?.[1] ?? gs?.match(/^GS2\.\d\.s(\d+)/)?.[1]
  const fbc = c.get('_fbc') ?? (extra.fbclid ? `fb.1.${Date.now()}.${extra.fbclid}` : undefined)
  const ip =
    (headers.get('x-forwarded-for') ?? '').split(',')[0].trim() ||
    headers.get('x-real-ip') ||
    undefined
  return {
    consent: {
      analytics: flags.get('analytics') === '1',
      marketing: flags.get('marketing') === '1',
    },
    gaClientId: ga && /^\d+\.\d+$/.test(ga) ? ga : undefined,
    gaSessionId: session,
    fbp: c.get('_fbp'),
    fbc,
    gclid: extra.gclid,
    ip,
    ua: headers.get('user-agent')?.slice(0, 400) ?? undefined,
    page: extra.page,
  }
}

const sha = (s: string) => createHash('sha256').update(s).digest('hex')
/** Ukrainian numbers as Meta wants them: digits with the country code (380XXXXXXXXX). */
/** 380XXXXXXXXX for a Ukrainian number, else the digits as typed (a foreign buyer) */
const phoneDigits = (p?: string | null) => phone380(p) ?? digits(p)

async function settings(payload: Payload): Promise<Settings> {
  return (await payload.findGlobal({
    slug: 'ad-tracking',
    depth: 0,
    overrideAccess: true,
  })) as Settings
}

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
const linesOf = (order: Order) =>
  ((order.lines as Line[] | null) ?? []).filter((l) => l && l.quantity > 0)
const itemId = (l: Line) => (l.variant ? `${l.product}-${l.variant}` : String(l.product))
const uah = (kop: number) => Math.round(kop) / 100

function metaBody(order: Order, ctx: AdContext, site: string, testCode?: string) {
  const [first, ...rest] = clean(order.contact?.fullName).toLowerCase().split(/\s+/)
  const email = clean(order.customerEmail).toLowerCase()
  const phone = phoneDigits(order.contact?.phone)
  const user: Record<string, unknown> = {
    ...(email && { em: [sha(email)] }),
    ...(phone && { ph: [sha(phone)] }),
    ...(first && { fn: [sha(first)] }),
    ...(rest.length && { ln: [sha(rest.join(' '))] }),
    country: [sha('ua')],
    ...(phone && { external_id: [sha(phone)] }),
    ...(ctx.ip && { client_ip_address: ctx.ip }),
    ...(ctx.ua && { client_user_agent: ctx.ua }),
    ...(ctx.fbp && { fbp: ctx.fbp }),
    ...(ctx.fbc && { fbc: ctx.fbc }),
  }
  const lines = linesOf(order)
  return {
    data: [
      {
        event_name: 'Purchase',
        event_time: Math.floor(Date.now() / 1000),
        event_id: `purchase-${order.orderNumber}`,
        action_source: 'website',
        event_source_url: ctx.page ?? `${site}/checkout`,
        user_data: user,
        custom_data: {
          currency: 'UAH',
          value: uah(order.amount ?? 0),
          order_id: String(order.orderNumber),
          content_type: 'product',
          content_ids: lines.map(itemId),
          contents: lines.map((l) => ({
            id: itemId(l),
            quantity: l.quantity,
            item_price: uah(l.price),
          })),
          num_items: lines.reduce((n, l) => n + l.quantity, 0),
        },
      },
    ],
    ...(testCode && { test_event_code: testCode }),
  }
}

function gaBody(order: Order, ctx: AdContext) {
  // No GA cookie (blocked or refused scripts, consent given at checkout): a fresh client id still counts the sale
  const clientId = ctx.gaClientId ?? `${randomInt(1e9, 2e9)}.${Math.floor(Date.now() / 1000)}`
  const lines = linesOf(order)
  return {
    client_id: clientId,
    timestamp_micros: Date.now() * 1000,
    consent: {
      ad_user_data: ctx.consent?.marketing ? 'GRANTED' : 'DENIED',
      ad_personalization: ctx.consent?.marketing ? 'GRANTED' : 'DENIED',
    },
    events: [
      {
        name: 'purchase',
        params: {
          transaction_id: String(order.orderNumber),
          currency: 'UAH',
          value: uah(order.amount ?? 0),
          ...(ctx.gaSessionId && { session_id: ctx.gaSessionId }),
          engagement_time_msec: 1,
          items: lines.map((l) => ({
            item_id: itemId(l),
            item_name: l.title,
            ...(l.options && { item_variant: l.options }),
            price: uah(l.total != null ? l.total / l.quantity : l.price),
            quantity: l.quantity,
          })),
        },
      },
    ],
  }
}

async function postMeta(s: Settings, body: unknown) {
  const pixel = clean(s.meta?.pixelId)
  const res = await fetch(
    `${META_API}/${encodeURIComponent(pixel)}/events?access_token=${encodeURIComponent(clean(s.meta?.accessToken))}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    },
  )
  const json = (await res.json().catch(() => ({}))) as {
    error?: { message?: string }
    events_received?: number
  }
  if (!res.ok || json.error) throw new Error(`Meta: ${json.error?.message ?? res.status}`)
  return json
}

async function postGa(s: Settings, body: unknown, debug = false) {
  const q = `measurement_id=${encodeURIComponent(clean(s.ga4?.measurementId))}&api_secret=${encodeURIComponent(clean(s.ga4?.apiSecret))}`
  const res = await fetch(`${GA_API}/${debug ? 'debug/' : ''}mp/collect?${q}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  })
  if (!res.ok) throw new Error(`Google Analytics: ${res.status}`)
  if (!debug) return {}
  const json = (await res.json().catch(() => ({}))) as {
    validationMessages?: { description?: string }[]
  }
  const bad = json.validationMessages?.[0]?.description
  if (bad) throw new Error(`Google Analytics: ${bad}`)
  return json
}

const metaReady = (s: Settings) => !!clean(s.meta?.pixelId) && !!clean(s.meta?.accessToken)
const gaReady = (s: Settings) =>
  /^G-[A-Z0-9]+$/.test(clean(s.ga4?.measurementId)) && !!clean(s.ga4?.apiSecret)

async function count(payload: Payload, key: keyof Stats, error: string | null) {
  const s = await settings(payload)
  const was = s.stats?.[key] ?? { sent: 0, failed: 0 }
  const now = {
    sent: was.sent + (error ? 0 : 1),
    failed: was.failed + (error ? 1 : 0),
    lastAt: new Date().toISOString(),
    lastError: error ?? was.lastError ?? null,
  }
  await payload.updateGlobal({
    slug: 'ad-tracking',
    overrideAccess: true,
    data: { stats: { ...s.stats, [key]: now } },
    context: { disableRevalidate: true },
  })
}

/** The order is a sale now (cash / transfer placed, card paid): send it once to GA4 and Meta, as far as the buyer
 * agreed. Never throws; failures are counted on the panel and logged. */
export async function sendPurchase(payload: Payload, order: Order): Promise<void> {
  try {
    if (!featureOn('ads')) return
    const ctx = (order.ads ?? null) as AdContext | null
    if (!ctx?.consent) return // an order a manager typed in, or made before the app was on
    const s = await settings(payload)
    const sent = { ...ctx.sent }
    const { siteUrl } = await import('@/lib/seo')
    const jobs: Promise<void>[] = []
    if (ctx.consent.marketing && metaReady(s) && !sent.meta) {
      jobs.push(
        (async () => {
          if (outboundOff()) return logBlocked(`Meta Purchase №${order.orderNumber}`)
          try {
            await postMeta(s, metaBody(order, ctx, siteUrl(), clean(s.meta?.testCode) || undefined))
            sent.meta = new Date().toISOString()
            await count(payload, 'meta', null)
          } catch (e) {
            payload.logger.error(`ads meta №${order.orderNumber}: ${(e as Error).message}`)
            await count(payload, 'meta', (e as Error).message)
          }
        })(),
      )
    }
    if (ctx.consent.analytics && gaReady(s) && !sent.ga4) {
      jobs.push(
        (async () => {
          if (outboundOff()) return logBlocked(`GA4 purchase №${order.orderNumber}`)
          try {
            await postGa(s, gaBody(order, ctx))
            sent.ga4 = new Date().toISOString()
            await count(payload, 'ga4', null)
          } catch (e) {
            payload.logger.error(`ads ga4 №${order.orderNumber}: ${(e as Error).message}`)
            await count(payload, 'ga4', (e as Error).message)
          }
        })(),
      )
    }
    if (!jobs.length) return
    await Promise.all(jobs)
    // Sent: what identified the browser isn't needed any more
    const done =
      (!ctx.consent.marketing || !metaReady(s) || sent.meta) &&
      (!ctx.consent.analytics || !gaReady(s) || sent.ga4)
    const next: AdContext = done ? { consent: ctx.consent, sent } : { ...ctx, sent }
    await payload.update({
      collection: 'orders',
      id: order.id,
      overrideAccess: true,
      data: { ads: next },
      context: { disableRevalidate: true },
    })
  } catch (e) {
    payload.logger.error(`ads №${order.orderNumber}: ${(e as Error).message}`)
  }
}

/** The panel: which accounts are filled, what was sent, the server container. */
export async function adState(payload: Payload) {
  const s = await settings(payload)
  return {
    on: featureOn('ads'),
    ga4: {
      ready: gaReady(s),
      browser: !!clean(s.ga4?.measurementId),
      ...(s.stats?.ga4 ?? { sent: 0, failed: 0 }),
    },
    meta: {
      ready: metaReady(s),
      browser: !!clean(s.meta?.pixelId),
      test: !!clean(s.meta?.testCode),
      ...(s.stats?.meta ?? { sent: 0, failed: 0 }),
    },
    googleAds: { ready: !!clean(s.googleAds?.conversionId) && !!clean(s.googleAds?.purchaseLabel) },
    serverGtm: clean(s.serverGtm?.url) || null,
    outboundOff: outboundOff(),
  }
}

/** «Перевірити»: a made-up purchase to Meta (only with the test code, so real stats stay clean) and to GA4's
 * validation server (it checks the request and records nothing). */
export async function sendTest(payload: Payload) {
  const s = await settings(payload)
  const { siteUrl } = await import('@/lib/seo')
  const order = {
    id: 0,
    orderNumber: 'TEST',
    amount: 100_00,
    customerEmail: 'test@example.com',
    contact: { fullName: 'Тест Тестович', phone: '0500000000' },
    lines: [{ product: 1, variant: null, title: 'Тестовий товар', price: 100_00, quantity: 1 }],
  } as unknown as Order
  const ctx: AdContext = {
    consent: { analytics: true, marketing: true },
    ip: '127.0.0.1',
    ua: 'payload-shop test',
  }
  const out: Record<string, string> = {}
  if (outboundOff()) return { blocked: 'OUTBOUND_OFF=1 — зовнішні запити вимкнені' }
  if (metaReady(s)) {
    const code = clean(s.meta?.testCode)
    if (!code)
      out.meta = 'Заповніть «Код тестових подій», щоб перевірка не потрапила в справжню статистику.'
    else
      out.meta = await postMeta(s, metaBody(order, ctx, siteUrl(), code)).then(
        (r) =>
          `Отримано подій: ${r.events_received ?? 0} — дивіться «Тестування подій» в Events Manager.`,
        (e: Error) => e.message,
      )
  } else out.meta = 'Не заповнено піксель і маркер.'
  if (gaReady(s))
    out.ga4 = await postGa(s, gaBody(order, ctx), true).then(
      () => 'Запит правильний — Google прийме покупки.',
      (e: Error) => e.message,
    )
  else out.ga4 = 'Не заповнено ідентифікатор G-… і секрет.'
  return out
}
