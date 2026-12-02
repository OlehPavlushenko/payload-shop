// Unfinished checkouts (server only; the logic of bioharmony/api/routes/draft.js) in the CheckoutDrafts collection:
// - saveDraft: the checkout form so far, once a phone or email is valid — created or updated by the page's key,
//   lines priced from the database, where the buyer came from (lib/attribution);
// - requestCallback: «Передзвоніть мені» (name + phone) → the same draft as a callback + a Telegram alert;
// - resumeDraft: the manager's link /checkout?resume=<key>.<token> → the cart's lines and the form back;
// - markOrdered: the order came → the draft is closed; if the shop brought the buyer back (they opened the
//   resume link, or a manager had called) the order is marked recovered («Повернуто магазином»).
// Uses the Payload Local API, lib/checkout/options, lib/attribution, lib/notify.server.
import { randomUUID } from 'node:crypto'
import type { Payload } from 'payload'

import type { Order, Product, Variant } from '@/payload-types'
import { sourceOf } from '@/lib/attribution'
import { formatUAH } from '@/lib/currency'
import { notify } from '@/lib/notify.server'

import { digits, formatPhone, type CheckoutForm } from './options'

const KEY = /^[\w-]{8,64}$/
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

export type DraftLine = { product: number; variant: number | null; title: string; options: string; price: number; quantity: number; image: string | null }

export const siteUrl = () => (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000').replace(/\/$/, '')
export const resumeUrl = (key: string, token: string) => `${siteUrl()}/checkout?resume=${key}.${token}`

async function priceLines(payload: Payload, raw: unknown): Promise<DraftLine[]> {
  const wanted = (Array.isArray(raw) ? raw : [])
    .map((i: any) => ({ product: Number(i?.product), variant: i?.variant ? Number(i.variant) : null, quantity: Math.floor(Number(i?.quantity)) }))
    .filter((i) => Number.isInteger(i.product) && i.quantity > 0 && i.quantity <= 99)
    .slice(0, 50)
  if (!wanted.length) return []
  const [{ docs: products }, { docs: variants }] = await Promise.all([
    payload.find({ collection: 'products', where: { id: { in: wanted.map((w) => w.product) } }, depth: 1, limit: 100, overrideAccess: true }),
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
    const v = w.variant ? (variants.find((d) => d.id === w.variant) as Variant | undefined) : undefined
    const img = p.gallery?.[0]?.image
    return [
      {
        product: p.id,
        variant: v?.id ?? null,
        title: p.title,
        options: (v?.options ?? []).map((o) => (typeof o === 'object' ? o.label : '')).filter(Boolean).join(' / '),
        price: (v ? v.priceInUAH : p.priceInUAH) ?? 0,
        quantity: w.quantity,
        image: typeof img === 'object' && img ? (img.url ?? null) : null,
      },
    ]
  })
}

async function byKey(payload: Payload, key: string) {
  const { docs } = await payload.find({ collection: 'checkout-drafts', where: { key: { equals: key } }, limit: 1, depth: 0, overrideAccess: true })
  return docs[0] ?? null
}

type Body = { key?: unknown; form?: Partial<CheckoutForm>; items?: unknown; attribution?: unknown; name?: unknown; phone?: unknown }

/** Upserts the draft; returns its resume token, or null when there's nothing to keep yet. */
async function upsert(payload: Payload, b: Body, extra: Record<string, unknown> = {}) {
  const key = String(b.key ?? '')
  if (!KEY.test(key)) return null
  const f = (b.form ?? {}) as Partial<CheckoutForm>
  const phone = formatPhone(String(b.phone ?? f.phone ?? ''))
  const email = String(f.email ?? '').trim().toLowerCase().slice(0, 160)
  const okPhone = digits(phone).length === 12
  const okEmail = EMAIL.test(email)
  if (!okPhone && !okEmail) return null

  const lines = await priceLines(payload, b.items)
  const src = sourceOf(b.attribution)
  const data = {
    fullName: String(b.name ?? f.fullName ?? '').trim().slice(0, 120),
    phone: okPhone ? phone : '',
    email: okEmail ? email : '',
    city: String(f.city ?? '').replace(/^(м\.|с\.|смт\.?)\s*/i, '').split(',')[0].slice(0, 80),
    items: lines,
    subtotal: lines.reduce((s, l) => s + l.price * l.quantity, 0),
    form: { ...f, comment: String(f.comment ?? '').slice(0, 1000) },
    channel: src.channel,
    campaign: src.utmCampaign,
    ...extra,
  }
  const cur = await byKey(payload, key)
  if (cur?.state === 'ordered') return { draft: cur, token: cur.token ?? '' }
  if (cur) {
    // A manager's work stays: a handled draft opens again only for a new callback
    const draft = await payload.update({ collection: 'checkout-drafts', id: cur.id, overrideAccess: true, data: { ...data, ...(cur.state === 'handled' && !extra.reason ? { state: 'handled' } : {}) } as never })
    return { draft, token: cur.token ?? '' }
  }
  const token = randomUUID().replace(/-/g, '')
  const draft = await payload.create({ collection: 'checkout-drafts', overrideAccess: true, data: { key, token, state: 'open', reason: 'not_confirmed', ...data } as never })
  return { draft, token }
}

export async function saveDraft(payload: Payload, b: Body) {
  const r = await upsert(payload, b)
  return r ? { ok: true, token: r.token } : { ok: false }
}

export async function requestCallback(payload: Payload, b: Body) {
  const r = await upsert(payload, b, { reason: 'callback', state: 'open', callbackAt: new Date().toISOString() })
  if (!r) return { ok: false, message: 'Вкажіть телефон у форматі +380…' }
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
  return { ok: true, token: r.token }
}

/** The resume link's draft: lines for the cart and the form (only open or handled drafts). */
export async function resumeDraft(payload: Payload, ref: string) {
  const [key, token] = ref.split('.')
  if (!KEY.test(key ?? '') || !token) return null
  const d = await byKey(payload, key)
  if (!d || d.token !== token || d.state === 'ordered') return null
  await payload.update({ collection: 'checkout-drafts', id: d.id, overrideAccess: true, data: { resumedAt: new Date().toISOString() } })
  return { key, token, items: ((d.items ?? []) as DraftLine[]).map(({ product, variant, quantity }) => ({ product, variant, quantity })), form: d.form ?? {} }
}

/** The order from this checkout: the draft is closed; a buyer the shop brought back marks the order recovered. */
export async function markOrdered(payload: Payload, key: unknown, order: Order) {
  if (!KEY.test(String(key ?? ''))) return
  const d = await byKey(payload, String(key))
  if (!d || d.state === 'ordered') return
  await payload.update({ collection: 'checkout-drafts', id: d.id, overrideAccess: true, data: { state: 'ordered', orderNumber: order.orderNumber } })
  const recovered = d.resumedAt ? 'link' : d.callbackAt || d.handledAt ? 'call' : null
  if (recovered) {
    await payload.update({ collection: 'orders', id: order.id, overrideAccess: true, data: { recovery: { ...order.recovery, recovered } } })
  }
}

/** How many buyers wait in «Незавершені»: open unfinished checkouts and unhandled declined cards (30 days). */
export async function recoveryCount(payload: Payload) {
  const since = new Date(Date.now() - 30 * 86400_000).toISOString()
  // Calls set for later («Заплановані») don't count until their time comes
  const nowIso = new Date().toISOString()
  const due = (field: string) => ({ or: [{ [field]: { exists: false } }, { [field]: { equals: null } }, { [field]: { less_than_equal: nowIso } }] })
  const [d, o] = await Promise.all([
    payload.count({ collection: 'checkout-drafts', overrideAccess: true, where: { and: [{ state: { equals: 'open' } }, { updatedAt: { greater_than_equal: since } }, due('callAgainAt')] } }),
    payload.count({
      collection: 'orders',
      overrideAccess: true,
      where: {
        and: [
          { createdAt: { greater_than_equal: since } },
          { status: { not_in: ['cancelled', 'refunded'] } },
          { paymentStatus: { equals: 'failed' } },
          { or: [{ 'recovery.handled': { equals: false } }, { 'recovery.handled': { exists: false } }] },
          due('recovery.callAgainAt'),
        ],
      },
    }),
  ])
  return d.totalDocs + o.totalDocs
}
