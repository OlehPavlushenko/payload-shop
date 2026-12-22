// Server-side conversions (app «ads», global ad-tracking): the purchase goes to Google Analytics 4 (Measurement
// Protocol), Meta (Conversions API) and TikTok (Events API, ./tiktok.server) from the shop's server, so an ad blocker,
// Safari / iOS limits or a closed tab don't lose it. At checkout adContextOf() keeps what the browser had — the cookie choice, GA's client id, Meta's
// _fbp / _fbc, the IP and the browser line — in the order's hidden `ads` field; sendPurchase() runs when the order
// counts as a sale (cash / transfer: placed; card: paid) and only for what the buyer agreed to (GA4: «analytics»,
// Meta, TikTok: «marketing»). These two dedupe it with the pixel's Purchase by event_id «purchase-<number>», GA4 by
// transaction_id. Each order is sent once (ads.sent), a failed call is
// tried once more; after sending, the IP and browser line are dropped.
// Contacts go to Meta and TikTok only hashed (SHA-256). OUTBOUND_OFF=1 blocks the calls (smoke tests). Also adState()
// for the admin panel and sendTest(). Uses node:crypto and fetch; read by app/(app)/next/checkout and settle.server.
import { randomInt } from 'node:crypto'
import type { Payload } from 'payload'

import { featureOn } from '@/lib/features'
import { logBlocked, outboundOff } from '@/lib/notify.server'
import { oneAtATime } from '@/lib/stock.server'
import type { Order } from '@/payload-types'

import {
  clean,
  itemId,
  linesOf,
  phoneDigits,
  sha,
  uah,
  type AdContext,
  type Settings,
  type Stats,
} from './kit.server'
import { adId } from './ids'
import { postTiktok, tiktokBody, tiktokReady } from './tiktok.server'

const META_API = 'https://graph.facebook.com/v21.0'
const GA_API = 'https://www.google-analytics.com'
const RETRY_MS = 5_000

function cookieMap(header: string | null) {
  const out = new Map<string, string>()
  for (const part of (header ?? '').split(';')) {
    const i = part.indexOf('=')
    if (i <= 0) continue
    const value = part.slice(i + 1).trim()
    // Any site script can leave a cookie like «x=100%»: it must not break the order
    try {
      out.set(part.slice(0, i).trim(), decodeURIComponent(value))
    } catch {
      out.set(part.slice(0, i).trim(), value)
    }
  }
  return out
}

/** An ad click's id from the browser (untrusted): only its own characters, no longer than the real ones get. */
const clickId = (v: unknown) =>
  typeof v === 'string' && /^[\w.~-]{1,1000}$/.test(v) ? v : undefined

/** What the browser had at checkout, kept on the order until the purchase is sent. `fbclid` from the visit's ad
 * click (lib/attribution) makes _fbc when the pixel's own cookie is missing. */
export function adContextOf(
  headers: Headers,
  extra: { fbclid?: unknown; gclid?: unknown; ttclid?: unknown; page?: string } = {},
): AdContext {
  const c = cookieMap(headers.get('cookie'))
  const fbclid = clickId(extra.fbclid)
  const flags = new Map(
    (c.get('cookie_consent') ?? '').split(',').map((p) => p.split(':') as [string, string]),
  )
  // _ga = GA1.1.<random>.<seconds> → client id «<random>.<seconds>»; _ga_<stream> = GS1.1.<session>.… / GS2.1.s<session>$…
  const ga = c.get('_ga')?.split('.').slice(-2).join('.')
  const gs = [...c.entries()].find(([k]) => /^_ga_[A-Z0-9]+$/.test(k))?.[1]
  const session = gs?.match(/^GS1\.\d\.(\d+)/)?.[1] ?? gs?.match(/^GS2\.\d\.s(\d+)/)?.[1]
  const fbc = c.get('_fbc') ?? (fbclid ? `fb.1.${Date.now()}.${fbclid}` : undefined)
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
    ttp: c.get('_ttp'),
    ttclid: clickId(extra.ttclid) ?? clickId(c.get('ttclid')),
    gclid: clickId(extra.gclid),
    ip,
    ua: headers.get('user-agent')?.slice(0, 400) ?? undefined,
    // Without the query: it may hold a private key (/checkout?resume=…)
    page: extra.page?.split(/[?#]/)[0],
  }
}

async function settings(payload: Payload): Promise<Settings> {
  return (await payload.findGlobal({
    slug: 'ad-tracking',
    depth: 0,
    overrideAccess: true,
  })) as Settings
}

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

const metaReady = (s: Settings) => !!adId('meta', s.meta?.pixelId) && !!clean(s.meta?.accessToken)
const gaReady = (s: Settings) => !!adId('ga4', s.ga4?.measurementId) && !!clean(s.ga4?.apiSecret)

/** One more try a little later: a timeout or a hiccup at their side. A repeat is counted once (event / order id). */
async function twice(post: () => Promise<unknown>) {
  try {
    await post()
  } catch {
    await new Promise((r) => setTimeout(r, RETRY_MS))
    await post()
  }
}

/** The panel's counters: one write for an order's accounts, orders one after another (else they lose each other's). */
async function count(payload: Payload, results: Map<keyof Stats, string | null>) {
  const stats: Stats = { ...(await settings(payload)).stats }
  for (const [key, error] of results) {
    const was = stats[key] ?? { sent: 0, failed: 0 }
    stats[key] = {
      sent: was.sent + (error ? 0 : 1),
      failed: was.failed + (error ? 1 : 0),
      lastAt: new Date().toISOString(),
      lastError: error ?? was.lastError ?? null,
    }
  }
  await payload.updateGlobal({
    slug: 'ad-tracking',
    overrideAccess: true,
    data: { stats },
    context: { disableRevalidate: true },
  })
}

/** The order is a sale now (cash / transfer placed, card paid): send it once to GA4, Meta and TikTok, as far as the
 * buyer agreed. Never throws; failures are counted on the panel and logged. */
export async function sendPurchase(payload: Payload, order: Order): Promise<void> {
  try {
    if (!featureOn('ads')) return
    const ctx = (order.ads ?? null) as AdContext | null
    if (!ctx?.consent) return // an order a manager typed in, or made before the app was on
    const s = await settings(payload)
    const sent = { ...ctx.sent }
    const { siteUrl } = await import('@/lib/seo')
    const { marketing, analytics } = ctx.consent
    const accounts: {
      key: keyof Stats
      label: string
      wanted: boolean
      post: () => Promise<unknown>
    }[] = [
      {
        key: 'meta',
        label: 'Meta Purchase',
        wanted: marketing && metaReady(s),
        post: () =>
          postMeta(s, metaBody(order, ctx, siteUrl(), clean(s.meta?.testCode) || undefined)),
      },
      {
        key: 'tiktok',
        label: 'TikTok Purchase',
        wanted: marketing && tiktokReady(s),
        post: () => postTiktok(s, tiktokBody(s, order, ctx, siteUrl())),
      },
      {
        key: 'ga4',
        label: 'GA4 purchase',
        wanted: analytics && gaReady(s),
        post: () => postGa(s, gaBody(order, ctx)),
      },
    ]
    const due = accounts.filter((a) => a.wanted && !sent[a.key])
    if (!due.length) return
    const results = new Map<keyof Stats, string | null>()
    await Promise.all(
      due.map(async ({ key, label, post }) => {
        if (outboundOff()) return logBlocked(`${label} №${order.orderNumber}`)
        try {
          await twice(post)
          sent[key] = new Date().toISOString()
          results.set(key, null)
        } catch (e) {
          payload.logger.error(`ads ${key} №${order.orderNumber}: ${(e as Error).message}`)
          results.set(key, (e as Error).message)
        }
      }),
    )
    // Sent: what identified the browser isn't needed any more
    const done = accounts.every((a) => !a.wanted || sent[a.key])
    const next: AdContext = done ? { consent: ctx.consent, sent } : { ...ctx, sent }
    await payload.update({
      collection: 'orders',
      id: order.id,
      overrideAccess: true,
      data: { ads: next },
      context: { disableRevalidate: true },
    })
    // After the order: a failed counter must not make a sent purchase look unsent
    if (results.size) await oneAtATime(() => count(payload, results))
  } catch (e) {
    payload.logger.error(`ads №${order.orderNumber}: ${(e as Error).message}`)
  }
}

/** Filled, but the storefront won't load a pixel with it */
const wrong = (account: Parameters<typeof adId>[0], v?: string | null) =>
  !!clean(v) && !adId(account, v)

/** The panel: which accounts are filled, what was sent, the server container. */
export async function adState(payload: Payload) {
  const s = await settings(payload)
  return {
    on: featureOn('ads'),
    ga4: {
      ready: gaReady(s),
      browser: !!adId('ga4', s.ga4?.measurementId),
      wrongId: wrong('ga4', s.ga4?.measurementId),
      ...(s.stats?.ga4 ?? { sent: 0, failed: 0 }),
    },
    meta: {
      ready: metaReady(s),
      browser: !!adId('meta', s.meta?.pixelId),
      wrongId: wrong('meta', s.meta?.pixelId),
      test: !!clean(s.meta?.testCode),
      ...(s.stats?.meta ?? { sent: 0, failed: 0 }),
    },
    tiktok: {
      ready: tiktokReady(s),
      browser: !!adId('tiktok', s.tiktok?.pixelId),
      wrongId: wrong('tiktok', s.tiktok?.pixelId),
      test: !!clean(s.tiktok?.testCode),
      ...(s.stats?.tiktok ?? { sent: 0, failed: 0 }),
    },
    googleAds: {
      ready: !!adId('ads', s.googleAds?.conversionId) && !!clean(s.googleAds?.purchaseLabel),
      wrongId: wrong('ads', s.googleAds?.conversionId),
    },
    serverGtm: clean(s.serverGtm?.url) || null,
    outboundOff: outboundOff(),
  }
}

/** «Перевірити»: a made-up purchase to Meta and TikTok (only with the test code, so real stats stay clean) and to
 * GA4's validation server (it checks the request and records nothing). */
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
  if (!tiktokReady(s)) out.tiktok = 'Не заповнено піксель і маркер.'
  else if (!clean(s.tiktok?.testCode))
    out.tiktok = 'Заповніть «Код тестових подій», щоб перевірка не потрапила в справжню статистику.'
  else
    out.tiktok = await postTiktok(s, tiktokBody(s, order, ctx, siteUrl())).then(
      () => 'Подію прийнято — дивіться «Test Events» в TikTok Events Manager.',
      (e: Error) => e.message,
    )
  if (gaReady(s))
    out.ga4 = await postGa(s, gaBody(order, ctx), true).then(
      () => 'Запит правильний — Google прийме покупки.',
      (e: Error) => e.message,
    )
  else out.ga4 = 'Не заповнено ідентифікатор G-… і секрет.'
  return out
}
