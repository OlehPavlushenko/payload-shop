// lib/ads: the purchase the shop's server sends to TikTok (what is hashed, the test code, the same event id as the
// pixel's), one order going to every connected account once, a refusal counted and sent again next time, the cookie
// choice respected; a broken cookie or a made-up click id harmless; the pixel's calls in the browser; private links. fetch and Payload are stand-ins, nothing leaves the machine.
import { createHash } from 'node:crypto'
import type { Payload } from 'payload'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/features', () => ({ featureOn: () => true }))
vi.mock('@/lib/notify.server', () => ({ outboundOff: () => false, logBlocked: () => undefined }))
vi.mock('@/lib/seo', () => ({ siteUrl: () => 'https://shop.test' }))

import { adEvent, adPurchase, setAdState } from '@/lib/ads/browser'
import { adId } from '@/lib/ads/ids'
import { hideOrderKey, isPrivateUrl } from '@/lib/ads/privateUrl'
import { adContextOf, sendPurchase } from '@/lib/ads/server'
import type { AdContext } from '@/lib/ads/kit.server'
import type { Order } from '@/payload-types'

const sha = (s: string) => createHash('sha256').update(s).digest('hex')
const order = (ads: AdContext) =>
  ({
    id: 7,
    orderNumber: 1007,
    amount: 560_00,
    customerEmail: ' Olena@Example.test ',
    contact: { fullName: 'Олена Тест', phone: '067 111 22 33' },
    lines: [{ product: 5, variant: 9, title: 'Крем', price: 280_00, quantity: 2 }],
    ads,
  }) as unknown as Order
const yes: AdContext = {
  consent: { analytics: true, marketing: true },
  ttp: 'ttp-1',
  ttclid: 'click-1',
  ip: '203.0.113.5',
  ua: 'Phone',
  page: 'https://shop.test/checkout',
}

let settings: Record<string, unknown>
let saved: AdContext | null
let calls: { url: string; headers: Record<string, string>; body: Record<string, never> }[]
let answer: (url: string) => Response
const payload = {
  logger: { error: () => undefined },
  findGlobal: async () => settings,
  updateGlobal: async ({ data }: { data: object }) => (settings = { ...settings, ...data }),
  update: async ({ data }: { data: { ads: AdContext } }) => (saved = data.ads),
} as unknown as Payload

beforeEach(() => {
  // The second try comes after 5 seconds: at once here
  vi.stubGlobal('setTimeout', (fn: () => void) => queueMicrotask(fn))
  settings = {
    ga4: { measurementId: 'G-TEST1', apiSecret: 's' },
    meta: { pixelId: '123456', accessToken: 'm' },
    tiktok: { pixelId: 'CTEST1234567890', accessToken: 'tt-key' },
  }
  saved = null
  calls = []
  answer = () => Response.json({ code: 0, message: 'OK' })
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    calls.push({
      url,
      headers: init.headers as Record<string, string>,
      body: JSON.parse(String(init.body)),
    })
    return answer(url)
  })
})
afterEach(() => vi.unstubAllGlobals())
const toTiktok = () => calls.filter((c) => c.url.includes('tiktok.com'))
const stats = () => settings.stats as Record<string, { sent: number; failed: number }>

describe('sendPurchase', () => {
  it('sends TikTok a Purchase with hashed contacts and the pixel’s event id', async () => {
    await sendPurchase(payload, order(yes))
    const [{ url, headers, body }] = toTiktok()
    expect(url).toBe('https://business-api.tiktok.com/open_api/v1.3/event/track/')
    expect(headers['Access-Token']).toBe('tt-key')
    expect(body).toMatchObject({
      event_source: 'web',
      event_source_id: 'CTEST1234567890',
      data: [
        {
          event: 'Purchase',
          event_id: 'purchase-1007',
          user: {
            email: sha('olena@example.test'),
            phone: sha('+380671112233'),
            ttclid: 'click-1',
            ttp: 'ttp-1',
            ip: '203.0.113.5',
            user_agent: 'Phone',
          },
          page: { url: 'https://shop.test/checkout' },
          properties: {
            currency: 'UAH',
            value: 560,
            order_id: '1007',
            contents: [{ content_id: '5-9', content_name: 'Крем', quantity: 2, price: 280 }],
          },
        },
      ],
    })
    expect(body).not.toHaveProperty('test_event_code')
    expect(JSON.stringify(body)).not.toMatch(/671112233|olena@/i)
  })

  it('one order reaches every account once; each is counted; the browser’s traces are dropped', async () => {
    await sendPurchase(payload, order(yes))
    expect(calls).toHaveLength(3)
    expect(Object.fromEntries(Object.entries(stats()).map(([k, v]) => [k, v.sent]))).toEqual({
      ga4: 1,
      meta: 1,
      tiktok: 1,
    })
    expect(saved).toEqual({
      consent: yes.consent,
      sent: { ga4: expect.any(String), meta: expect.any(String), tiktok: expect.any(String) },
    })
    await sendPurchase(payload, order(saved!))
    expect(calls).toHaveLength(3)
  })

  it('a refusal (also with HTTP 200) is counted, and only that account gets the order again', async () => {
    answer = (url) =>
      Response.json(url.includes('tiktok') ? { code: 40105, message: 'bad token' } : { code: 0 })
    await sendPurchase(payload, order(yes))
    expect(toTiktok()).toHaveLength(2) // tried once more
    expect(stats().tiktok).toMatchObject({ sent: 0, failed: 1, lastError: 'TikTok: bad token' })
    expect(saved).toMatchObject({ ttclid: 'click-1', sent: { meta: expect.any(String) } })
    answer = () => Response.json({ code: 0 })
    calls = []
    await sendPurchase(payload, order(saved!))
    expect(calls).toHaveLength(1)
    expect(stats().tiktok).toMatchObject({ sent: 1, failed: 1 })
  })

  it('a hiccup at their side is tried again and counts as sent', async () => {
    let n = 0
    answer = (url) =>
      url.includes('tiktok') && !n++
        ? new Response('', { status: 502 })
        : Response.json({ code: 0 })
    await sendPurchase(payload, order(yes))
    expect(stats().tiktok).toMatchObject({ sent: 1, failed: 0 })
  })

  it('a counter that cannot be saved does not lose the «sent» mark', async () => {
    const broken = { ...payload, updateGlobal: () => Promise.reject(new Error('locked')) }
    await sendPurchase(broken as unknown as Payload, order(yes))
    expect(saved?.sent).toMatchObject({ tiktok: expect.any(String) })
  })

  it('without «Маркетинг» neither TikTok nor Meta hears about the order', async () => {
    await sendPurchase(payload, order({ ...yes, consent: { analytics: true, marketing: false } }))
    expect(calls.map((c) => new URL(c.url).host)).toEqual(['www.google-analytics.com'])
  })

  it('the test code marks the event as a test', async () => {
    settings.tiktok = { ...(settings.tiktok as object), testCode: 'TEST1' }
    await sendPurchase(payload, order(yes))
    expect(toTiktok()[0].body).toMatchObject({ test_event_code: 'TEST1' })
  })

  it('checkout keeps TikTok’s cookie and the ad click', () => {
    const headers = new Headers({ cookie: '_ttp=abc; cookie_consent=analytics:0,marketing:1' })
    expect(adContextOf(headers, { ttclid: 'c1' })).toMatchObject({
      ttp: 'abc',
      ttclid: 'c1',
      consent: { analytics: false, marketing: true },
    })
  })

  it('a broken cookie, a made-up click id and a private address never reach the accounts', () => {
    const headers = new Headers({ cookie: 'x=100%; cookie_consent=analytics:1,marketing:1' })
    const page = 'https://shop.test/checkout?resume=key.token'
    const ctx = adContextOf(headers, { ttclid: { a: 1 }, fbclid: 'x'.repeat(5000), page })
    expect(ctx).toMatchObject({
      consent: { analytics: true, marketing: true },
      page: 'https://shop.test/checkout',
    })
    expect(ctx.ttclid).toBeUndefined()
    expect(ctx.fbc).toBeUndefined()
    expect(adContextOf(headers, { ttclid: 'E.C.P.' + 'a'.repeat(400) }).ttclid).toHaveLength(406)
  })
})

describe('the pixel in the browser', () => {
  const item = { id: 5, variant: 9, title: 'Крем', price: 280_00, quantity: 2 }
  it('gets the shop’s events and one Purchase per order, only after consent', () => {
    const track = vi.fn()
    const identify = vi.fn()
    Object.assign(window, { ttq: { track, identify } })
    setAdState({ tiktok: 'CTEST1234567890' }, { analytics: true, marketing: false })
    adEvent('cart', [item])
    expect(track).not.toHaveBeenCalled()

    setAdState({ tiktok: 'CTEST1234567890' }, { analytics: true, marketing: true })
    adEvent('cart', [item])
    expect(track.mock.calls[0].slice(0, 2)).toEqual([
      'AddToCart',
      {
        currency: 'UAH',
        value: 560,
        content_type: 'product',
        contents: [{ content_id: '5-9', content_name: 'Крем', quantity: 2, price: 280 }],
      },
    ])
    const sale = { number: 1007, total: 560_00, items: [item], phone: '067 111 22 33' }
    adPurchase(sale)
    adPurchase(sale)
    expect(track).toHaveBeenCalledTimes(2)
    expect(track.mock.calls[1][0]).toBe('Purchase')
    expect(track.mock.calls[1][2]).toEqual({ event_id: 'purchase-1007' })
    expect(identify).toHaveBeenCalledWith({ phone_number: '+380671112233' })
  })
})

describe('private links', () => {
  it('are told from ordinary pages', () => {
    for (const url of [
      '/subscription/5.abc',
      '/review/1005.abc?utm_source=review_ask',
      '/reset-password?token=x',
      '/checkout?resume=a.b',
      '/orders/7?email=a%40b.c&accessToken=x',
      '/checkout/thank-you?order=1005&t=x',
    ])
      expect(isPrivateUrl(url), url).toBe(true)
    for (const url of ['/', '/shop?sort=price', '/checkout', '/checkout/thank-you?order=1005'])
      expect(isPrivateUrl(url), url).toBe(false)
  })

  it('the thank-you address loses its key, other addresses stay', () => {
    const key = '0b6f8a52-1111-4222-8333-444455556666'
    expect(hideOrderKey(`/checkout/thank-you?order=1005&t=${key}`)).toBe(
      '/checkout/thank-you?order=1005',
    )
    expect(hideOrderKey('/checkout/thank-you?order=1005&t=short')).toContain('t=short')
    expect(hideOrderKey('/shop?t=1')).toBe('/shop?t=1')
  })
})

it('an id of the wrong shape is refused everywhere the same way', () => {
  expect(adId('tiktok', ' C0TEST1234567890 ')).toBe('C0TEST1234567890')
  expect(adId('tiktok', 'мій піксель')).toBeUndefined()
  expect(adId('meta', 'G-ABC')).toBeUndefined()
  expect(adId('ga4', '')).toBeUndefined()
})
