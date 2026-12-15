// Unfinished checkouts (server only; the logic of bioharmony/api/routes/draft.js) in the CheckoutDrafts collection:
// - saveDraft: the checkout form so far, once a phone or email is valid — created or updated by the page's key,
//   lines priced from the database, where the buyer came from (lib/attribution);
// - requestCallback: «Передзвоніть мені» (name + phone) → the same draft as a callback + a Telegram alert;
// - resumeDraft: the manager's link /checkout?resume=<key>.<token> → the cart's lines and the form back;
// - markOrdered: the order came → the draft is closed, and the buyer's other open drafts (same phone or email); if the shop brought the buyer back (they opened the
//   resume link, or a manager had called) the order is marked recovered («Повернуто магазином»).
// Only known form fields are kept (strings cut to size). An existing draft changes only with its token, which the
// browser holds in an httpOnly cookie (DRAFT_COOKIE, set by the routes when the draft is made or resumed) — a key
// alone neither updates a draft nor reveals its token.
// Uses the Payload Local API, lib/checkout/options, lib/attribution, lib/notify.server, lib/http.server.
import { featureOn } from '@/lib/features'
import { randomUUID } from 'node:crypto'
import type { Payload, Where } from 'payload'

import type { Order, Product, Variant } from '@/payload-types'
import { sourceOf } from '@/lib/attribution'
import { formatUAH } from '@/lib/currency'
import { notify } from '@/lib/notify.server'

import { timingSafeEqualStr } from '@/lib/http.server'

import { cartLinesIn } from './lines'
import { digits, formatPhone } from '@/lib/phone'
import { CARRIERS, METHODS, PAYMENTS, type CheckoutForm } from './options'
import { cityShort } from '@/lib/admin/format'

const KEY = /^[\w-]{8,64}$/
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

export type DraftLine = {
  product: number
  variant: number | null
  title: string
  options: string
  price: number
  quantity: number
  image: string | null
}

export const siteUrl = () =>
  (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000').replace(/\/$/, '')
/** The cookie with «<key>.<token>» of this browser's draft (httpOnly, sent to /next/checkout/*). */
export const DRAFT_COOKIE = 'bh-draft'
export const draftCookie = (key: string, token: string) =>
  `${DRAFT_COOKIE}=${key}.${token}; Path=/next/checkout; HttpOnly; SameSite=Lax; Max-Age=${30 * 86400}${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`
/** The draft token from the request's cookie when it is for this key, else ''. */
export function draftTokenOf(cookieHeader: string | null, key: unknown) {
  const m = (cookieHeader ?? '').match(/(?:^|;\s*)bh-draft=([\w-]{8,64})\.([0-9a-f]{16,64})/)
  return m && m[1] === key ? m[2] : ''
}

export const resumeUrl = (key: string, token: string) =>
  `${siteUrl()}/checkout?resume=${key}.${token}`

async function priceLines(payload: Payload, raw: unknown): Promise<DraftLine[]> {
  const wanted = cartLinesIn(raw)
  if (!wanted.length) return []
  const [{ docs: products }, { docs: variants }] = await Promise.all([
    payload.find({
      collection: 'products',
      where: { id: { in: wanted.map((w) => w.product) } },
      depth: 1,
      limit: 100,
      overrideAccess: true,
    }),
    payload.find({
      collection: 'variants',
      where: { id: { in: wanted.map((w) => w.variant).filter(Boolean) as number[] } },
      depth: 1,
      limit: 100,
      overrideAccess: true,
    }),
  ])
  return wanted.flatMap((w) => {
    const p = products.find((d) => d.id === w.product) as Product | undefined
    if (!p) return []
    const v = w.variant
      ? (variants.find((d) => d.id === w.variant) as Variant | undefined)
      : undefined
    const img = p.gallery?.[0]?.image
    return [
      {
        product: p.id,
        variant: v?.id ?? null,
        title: p.title,
        options: (v?.options ?? [])
          .map((o) => (typeof o === 'object' ? o.label : ''))
          .filter(Boolean)
          .join(' / '),
        price: (v ? v.priceInUAH : p.priceInUAH) ?? 0,
        quantity: w.quantity,
        image: typeof img === 'object' && img ? (img.url ?? null) : null,
      },
    ]
  })
}

async function byKey(payload: Payload, key: string) {
  const { docs } = await payload.find({
    collection: 'checkout-drafts',
    where: { key: { equals: key } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  return docs[0] ?? null
}

type Body = {
  key?: unknown
  form?: Partial<CheckoutForm>
  items?: unknown
  attribution?: unknown
  name?: unknown
  phone?: unknown
}

const cut = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '')

/** The form as sent, cut to the known fields and sizes (anything else the client sends is dropped). */
function cleanDraftForm(raw: unknown): Partial<CheckoutForm> {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  return {
    fullName: cut(r.fullName, 120),
    email: cut(r.email, 160),
    phone: cut(r.phone, 40),
    dontCall: r.dontCall === true,
    subscribe: r.subscribe === true,
    carrier: (typeof r.carrier === 'string' && r.carrier in CARRIERS
      ? r.carrier
      : 'np') as CheckoutForm['carrier'],
    method: (typeof r.method === 'string' && r.method in METHODS
      ? r.method
      : 'warehouse') as CheckoutForm['method'],
    city: cut(r.city, 160),
    cityRef: cut(r.cityRef, 64),
    point: cut(r.point, 240),
    pointRef: cut(r.pointRef, 64),
    zip: cut(r.zip, 5),
    street: cut(r.street, 160),
    house: cut(r.house, 20),
    apartment: cut(r.apartment, 20),
    payment: (typeof r.payment === 'string' && r.payment in PAYMENTS
      ? r.payment
      : 'card') as CheckoutForm['payment'],
    comment: cut(r.comment, 1000),
  }
}

/** Upserts the draft (an existing one only with its token): the draft, its token and whether it is new; null when
 *  there's nothing to keep yet or the token doesn't match. */
async function upsert(
  payload: Payload,
  b: Body,
  token: string,
  extra: Record<string, unknown> = {},
) {
  const key = String(b.key ?? '')
  if (!KEY.test(key)) return null
  const f = cleanDraftForm(b.form)
  const phone = formatPhone(String(b.phone ?? f.phone ?? ''))
  const email = String(f.email ?? '')
    .trim()
    .toLowerCase()
    .slice(0, 160)
  const okPhone = digits(phone).length === 12
  const okEmail = EMAIL.test(email)
  if (!okPhone && !okEmail) return null

  const lines = await priceLines(payload, b.items)
  const src = sourceOf(b.attribution)
  const data = {
    fullName: String(b.name ?? f.fullName ?? '')
      .trim()
      .slice(0, 120),
    phone: okPhone ? phone : '',
    email: okEmail ? email : '',
    city: cityShort(String(f.city ?? '')).slice(0, 80),
    items: lines,
    subtotal: lines.reduce((s, l) => s + l.price * l.quantity, 0),
    form: f,
    channel: src.channel,
    campaign: src.utmCampaign,
    ...extra,
  }
  const cur = await byKey(payload, key)
  if (cur) {
    // Someone else's key (no matching token): nothing changes
    if (!cur.token || !timingSafeEqualStr(token, cur.token)) return null
    if (cur.state === 'ordered') return { draft: cur, token: cur.token, created: false }
    // A manager's work stays: a handled draft opens again only for a new callback
    const draft = await payload.update({
      collection: 'checkout-drafts',
      id: cur.id,
      overrideAccess: true,
      data: {
        ...data,
        ...(cur.state === 'handled' && !extra.reason ? { state: 'handled' } : {}),
      } as never,
    })
    return { draft, token: cur.token, created: false }
  }
  const fresh = randomUUID().replace(/-/g, '')
  const draft = await payload.create({
    collection: 'checkout-drafts',
    overrideAccess: true,
    data: { key, token: fresh, state: 'open', reason: 'not_confirmed', ...data } as never,
  })
  return { draft, token: fresh, created: true }
}

/** The autosave; `token` = the cookie's token for this key. { ok, cookie } — a new draft's cookie for the route to set. */
export async function saveDraft(payload: Payload, b: Body, token: string) {
  const r = await upsert(payload, b, token)
  return r
    ? { ok: true as const, cookie: r.created ? draftCookie(r.draft.key, r.token) : null }
    : { ok: false as const, cookie: null }
}

export async function requestCallback(payload: Payload, b: Body, token: string) {
  const r = await upsert(payload, b, token, {
    reason: 'callback',
    state: 'open',
    callbackAt: new Date().toISOString(),
  })
  if (!r) return { ok: false as const, message: 'Вкажіть телефон у форматі +380…', cookie: null }
  const d = r.draft
  const items = ((d.items ?? []) as DraftLine[]).map((l) => `${l.title} × ${l.quantity}`).join(', ')
  await notify(payload, 'callback', {
    title: '📞 Просять передзвонити',
    lines: [
      ['Ім’я', d.fullName],
      ['Телефон', d.phone],
      ['Місто', d.city],
      ['Товари', items],
      ['Сума', d.subtotal ? formatUAH(d.subtotal) : ''],
    ],
    buttons: [['Відкрити «Незавершені»', `${siteUrl()}/admin/recovery`]],
    copy: ['Посилання для клієнта', resumeUrl(d.key, r.token)],
  })
  return { ok: true as const, cookie: r.created ? draftCookie(d.key, r.token) : null }
}

/** The resume link's draft: lines for the cart and the form (only open or handled drafts). */
export async function resumeDraft(payload: Payload, ref: string) {
  const [key, token] = ref.split('.')
  if (!KEY.test(key ?? '') || !token) return null
  const d = await byKey(payload, key)
  if (!d || !timingSafeEqualStr(token, d.token) || d.state === 'ordered') return null
  await payload.update({
    collection: 'checkout-drafts',
    id: d.id,
    overrideAccess: true,
    data: { resumedAt: new Date().toISOString() },
  })
  return {
    key,
    token,
    items: ((d.items ?? []) as DraftLine[]).map(({ product, variant, quantity }) => ({
      product,
      variant,
      quantity,
    })),
    form: d.form ?? {},
  }
}

/** The order from this checkout: the draft is closed; a buyer the shop brought back marks the order recovered. */
export async function markOrdered(payload: Payload, key: unknown, order: Order) {
  // The page's own draft, and the buyer's other open drafts (another tab, phone or day — matched by phone or email):
  // a buyer who has ordered isn't called about an older attempt
  const own = KEY.test(String(key ?? '')) ? await byKey(payload, String(key)) : null
  const phone = order.contact?.phone ?? ''
  const email = (order.customerEmail ?? '').toLowerCase()
  // By the phone (the number a manager calls); an e-mail closes only drafts that have no phone — a typed e-mail alone
  // shouldn't close (and claim as «recovered») another buyer's attempt that has a number to call
  const noPhone: Where = {
    or: [{ phone: { exists: false } }, { phone: { equals: '' } }, { phone: { equals: null } }],
  }
  const same: Where[] = [
    ...(phone ? [{ phone: { equals: phone } }] : []),
    ...(email ? [{ and: [{ email: { equals: email } }, noPhone] }] : []),
  ]
  const { docs: others } = same.length
    ? await payload.find({
        collection: 'checkout-drafts',
        where: { and: [{ state: { in: ['open', 'handled'] } }, { or: same }] },
        limit: 20,
        depth: 0,
        overrideAccess: true,
      })
    : { docs: [] }
  const drafts = [
    ...(own && own.state !== 'ordered' ? [own] : []),
    ...others.filter((d) => d.id !== own?.id),
  ]
  if (!drafts.length) return
  for (const d of drafts) {
    await payload.update({
      collection: 'checkout-drafts',
      id: d.id,
      overrideAccess: true,
      data: { state: 'ordered', orderNumber: order.orderNumber },
    })
  }
  const recovered = drafts.some((d) => d.resumedAt)
    ? 'link'
    : drafts.some((d) => d.callbackAt || d.handledAt)
      ? 'call'
      : null
  if (recovered) {
    await payload.update({
      collection: 'orders',
      id: order.id,
      overrideAccess: true,
      data: { recovery: { ...order.recovery, recovered } },
    })
  }
}

/** How many buyers wait in «Незавершені»: open unfinished checkouts and unhandled declined / unpaid cards (30 days). */
export async function recoveryCount(payload: Payload) {
  if (!featureOn('recovery')) return 0
  const since = new Date(Date.now() - 30 * 86400_000).toISOString()
  // Calls set for later («Заплановані») don't count until their time comes
  const nowIso = new Date().toISOString()
  const due = (field: string) => ({
    or: [
      { [field]: { exists: false } },
      { [field]: { equals: null } },
      { [field]: { less_than_equal: nowIso } },
    ],
  })
  const [d, o] = await Promise.all([
    payload.count({
      collection: 'checkout-drafts',
      overrideAccess: true,
      where: {
        and: [
          { state: { equals: 'open' } },
          { updatedAt: { greater_than_equal: since } },
          due('callAgainAt'),
        ],
      },
    }),
    payload.count({
      collection: 'orders',
      overrideAccess: true,
      where: {
        and: [
          { createdAt: { greater_than_equal: since } },
          { status: { not_in: ['cancelled', 'refunded'] } },
          // Like the «Незавершені» list: a declined card, or a card order still unpaid after 30 minutes
          { 'payment.type': { equals: 'card' } },
          {
            or: [
              { paymentStatus: { equals: 'failed' } },
              {
                and: [
                  { paymentStatus: { equals: 'pending' } },
                  { createdAt: { less_than: new Date(Date.now() - 30 * 60_000).toISOString() } },
                ],
              },
            ],
          },
          {
            or: [
              { 'recovery.handled': { equals: false } },
              { 'recovery.handled': { exists: false } },
            ],
          },
          due('recovery.callAgainAt'),
        ],
      },
    }),
  ])
  return d.totalDocs + o.totalDocs
}
