// Admin endpoints of the Discounts collection (docs/DISCOUNTS.md §6), admins only:
//   POST /api/discounts/:id/codes      { prefix, length, count, usageLimit } → { created, total }: one-off codes
//                                       (collections/DiscountCodes) from an alphabet without look-alikes (no 0/O, 1/I/L),
//                                       up to 10 000 at once, inserted in batches straight into SQLite
//   GET  /api/discounts/:id/codes      → { total, used, recent }: how many, how many used, the latest 8
//   GET  /api/discounts/:id/codes.csv  → CSV «код; створено; використано; замовлення» (Excel opens it)
//   GET  /api/discounts/stats?days=90  → { [id]: Stats }: per discount — uses (orders), revenue (goods after discounts,
//                                       minus refunds; cancelled orders aside), the discount's cost, the average order with
//                                       it against those without it, the share of buyers' first orders
//   POST /api/discounts/:id/preview    { items: [{ product, variant, quantity }] } → the engine on that cart with this
//                                       discount as saved (lib/discounts/server include) + warnings
//   GET  /api/discounts/:id/warnings   → { warnings: string[] }: «може зробити товар безкоштовним», «поєднується з N
//                                       іншими автоматичними знижками», «подарунка немає в наявності»
// Uses the Payload Local API, the adapter's drizzle instance (bulk insert), lib/discounts/server; the stats are in
// ./adminStats.server.
import { drizzleOf } from '@/lib/db/sqlite.server'
import { fail, routeId } from '@/lib/api.server'
import { randomInt } from 'node:crypto'

import { sql } from '@payloadcms/db-sqlite'
import type { Endpoint, Payload, PayloadRequest } from 'payload'

import { can } from '@/access/roles'
import { cartLinesIn } from '@/lib/checkout/lines'
import type { Discount } from '@/payload-types'

import { priceCartOnServer } from './server'
import { stats } from './adminStats.server'

export type { DiscountStats } from './adminStats.server'
import { kyivFull, uahExact } from '@/lib/admin/format'

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const deny = () => fail('Лише для адміністраторів', 403)
const idParam = (req: PayloadRequest) => routeId(req) ?? 0
const idOf = (v: unknown) => (v && typeof v === 'object' ? (v as { id: number }).id : (v as number))
const ids = (v: unknown) =>
  Array.isArray(v) ? v.map(idOf).filter((x): x is number => typeof x === 'number') : []
const uah = uahExact

async function discountOf(req: PayloadRequest) {
  const id = idParam(req)
  if (!Number.isInteger(id)) return null
  return (await req.payload
    .findByID({ collection: 'discounts', id, depth: 0, overrideAccess: true })
    .catch(() => null)) as Discount | null
}

// ── One-off codes ──
const generate: Endpoint = {
  path: '/:id/codes',
  method: 'post',
  handler: async (req) => {
    if (!can(req.user, 'content')) return deny()
    const d = await discountOf(req)
    if (!d) return fail('Знижку не знайдено', 404)
    if (d.trigger === 'automatic') return fail('Коди — лише для знижки «промокодом».', 400)
    const body = ((await req.json?.().catch(() => null)) ?? {}) as Record<string, unknown>
    const prefix = String(body.prefix ?? '')
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, '')
      .slice(0, 12)
    const length = Math.min(12, Math.max(6, Math.floor(Number(body.length) || 8)))
    const count = Math.min(10000, Math.max(1, Math.floor(Number(body.count) || 0)))
    const limit = Math.min(1000, Math.max(1, Math.floor(Number(body.usageLimit) || 1)))
    if (!Number(body.count)) return fail('Вкажіть, скільки кодів створити.', 400)

    // Codes already taken (any discount) and the discounts' own codes
    const db = drizzleOf(req.payload)
    const taken = new Set<string>()
    for (const row of (await db.all(
      sql`SELECT code FROM discount_codes WHERE code LIKE ${prefix + '%'}`,
    )) as { code: string }[])
      taken.add(row.code)
    for (const row of (await db.all(sql`SELECT code FROM discounts`)) as { code: string }[])
      taken.add(row.code)
    const fresh: string[] = []
    let tries = 0
    while (fresh.length < count && tries < count * 20) {
      tries++
      let c = prefix
      for (let i = 0; i < length; i++) c += ALPHABET[randomInt(ALPHABET.length)]
      if (taken.has(c)) continue
      taken.add(c)
      fresh.push(c)
    }
    const now = new Date().toISOString()
    for (let i = 0; i < fresh.length; i += 400) {
      const part = fresh.slice(i, i + 400)
      await db.run(
        sql`INSERT INTO discount_codes (code, discount_id, usage_limit, times_used, updated_at, created_at) VALUES ${sql.join(
          part.map((c) => sql`(${c}, ${d.id}, ${limit}, 0, ${now}, ${now})`),
          sql`, `,
        )}`,
      )
    }
    const { totalDocs } = await req.payload.count({
      collection: 'discount-codes',
      where: { discount: { equals: d.id } },
      overrideAccess: true,
    })
    return Response.json({ created: fresh.length, total: totalDocs })
  },
}

const codesInfo: Endpoint = {
  path: '/:id/codes',
  method: 'get',
  handler: async (req) => {
    if (!can(req.user, 'content')) return deny()
    const id = idParam(req)
    const where = { discount: { equals: id } }
    const [all, used, recent] = await Promise.all([
      req.payload.count({ collection: 'discount-codes', where, overrideAccess: true }),
      req.payload.count({
        collection: 'discount-codes',
        where: { and: [where, { timesUsed: { greater_than: 0 } }] },
        overrideAccess: true,
      }),
      req.payload.find({
        collection: 'discount-codes',
        where,
        sort: '-id',
        limit: 8,
        depth: 0,
        overrideAccess: true,
      }),
    ])
    return Response.json({
      total: all.totalDocs,
      used: used.totalDocs,
      recent: recent.docs.map((c) => ({
        code: c.code,
        timesUsed: c.timesUsed ?? 0,
        usageLimit: c.usageLimit ?? 1,
        lastOrder: c.lastOrder ?? null,
      })),
    })
  },
}

const codesCsv: Endpoint = {
  path: '/:id/codes.csv',
  method: 'get',
  handler: async (req) => {
    if (!can(req.user, 'content')) return deny()
    const d = await discountOf(req)
    if (!d) return new Response('Знижку не знайдено', { status: 404 })
    const { docs } = await req.payload.find({
      collection: 'discount-codes',
      where: { discount: { equals: d.id } },
      sort: 'id',
      pagination: false,
      depth: 0,
      overrideAccess: true,
    })
    const date = kyivFull
    const rows = [
      ['Код', 'Створено', 'Використано', 'Ліміт', 'Замовлення', 'Коли використано'],
      ...docs.map((c) => [
        c.code,
        date(c.createdAt),
        c.timesUsed ?? 0,
        c.usageLimit ?? 1,
        c.lastOrder ?? '',
        date(c.usedAt),
      ]),
    ]
    const csv = '﻿' + rows.map((r) => r.map((v) => String(v)).join(';')).join('\r\n')
    return new Response(csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="codes-${d.code.toLowerCase()}.csv"`,
      },
    })
  },
}

// ── «Перевірити на кошику» and the warnings ──
async function warningsFor(payload: Payload, d: Discount): Promise<string[]> {
  const out: string[] = []
  // Free goods: 100%, a fixed price of 0, a per-item sum at least the cheapest product in scope
  if ((d.type === 'percentage' || d.type === 'nthItem') && (d.percent ?? 0) >= 100)
    out.push('Знижка може зробити товар безкоштовним (100%).')
  if (d.type === 'fixedPrice' && !(d.fixedPrice ?? 0))
    out.push('Знижка може зробити товар безкоштовним (ціна 0 ₴).')
  if (d.type === 'fixedPerItem' && (d.amount ?? 0) > 0) {
    const where =
      d.appliesTo === 'products'
        ? { id: { in: ids(d.products) } }
        : d.appliesTo === 'categories'
          ? { categories: { in: ids(d.categories) } }
          : { id: { exists: true } }
    const { docs } = await payload.find({
      collection: 'products',
      where: where as never,
      sort: 'priceInUAH',
      limit: 1,
      depth: 0,
      overrideAccess: true,
      select: { priceInUAH: true, title: true },
    })
    const cheapest = docs[0]
    if (cheapest && (cheapest.priceInUAH ?? 0) <= (d.amount ?? 0))
      out.push(
        `Знижка може зробити товар безкоштовним: «${cheapest.title}» коштує ${uah(cheapest.priceInUAH ?? 0)}, а знижка — ${uah(d.amount ?? 0)} за шт.`,
      )
  }
  // Other automatic discounts it stacks with
  const { docs: autos } = await payload.find({
    collection: 'discounts',
    where: {
      and: [
        { trigger: { equals: 'automatic' } },
        { active: { equals: true } },
        { id: { not_equals: d.id } },
      ],
    },
    pagination: false,
    depth: 0,
    overrideAccess: true,
  })
  const cls = (x: Discount) =>
    x.type === 'freeShipping'
      ? 'shipping'
      : (x.type === 'percentage' || x.type === 'fixed') && (x.appliesTo ?? 'order') === 'order'
        ? 'order'
        : 'product'
  const allows = (x: Discount, c: string) =>
    (x.combinesWith as Record<string, boolean | null | undefined> | null | undefined)?.[c] !== false
  const live = autos.filter((x) => !(x.endsAt && Date.parse(x.endsAt) < Date.now()))
  const stack = live.filter((x) => allows(d, cls(x)) && allows(x, cls(d)))
  if (stack.length)
    out.push(
      `Поєднується з ${stack.length} ${stack.length === 1 ? 'іншою автоматичною знижкою' : 'іншими автоматичними знижками'}: ${stack.map((x) => `«${x.title || x.code}»`).join(', ')}.`,
    )
  // The gift's stock
  if (d.type === 'gift') {
    const vid = ids(d.giftVariant)[0]
    const pid = ids(d.giftProduct)[0]
    const doc = vid
      ? await payload
          .findByID({ collection: 'variants', id: vid, depth: 0, overrideAccess: true })
          .catch(() => null)
      : pid
        ? await payload
            .findByID({ collection: 'products', id: pid, depth: 0, overrideAccess: true })
            .catch(() => null)
        : null
    if (!pid) out.push('Не обрано товар-подарунок.')
    else if (((doc as { inventory?: number | null } | null)?.inventory ?? 0) <= 0)
      out.push('Подарунка немає в наявності — знижка не діятиме, доки його не поповнять.')
  }
  return out
}

const warnings: Endpoint = {
  path: '/:id/warnings',
  method: 'get',
  handler: async (req) => {
    if (!can(req.user, 'content')) return deny()
    const d = await discountOf(req)
    if (!d) return Response.json({ warnings: [] })
    return Response.json(
      { warnings: await warningsFor(req.payload, d) },
      { headers: { 'Cache-Control': 'private, no-store' } },
    )
  },
}

const preview: Endpoint = {
  path: '/:id/preview',
  method: 'post',
  handler: async (req) => {
    if (!can(req.user, 'content')) return deny()
    const d = await discountOf(req)
    if (!d) return fail('Спершу збережіть знижку', 404)
    const body = ((await req.json?.().catch(() => null)) ?? {}) as { items?: unknown[] }
    const items = cartLinesIn(body.items, 30)
    if (!items.length) return fail('Додайте товари', 400)
    const priced = await priceCartOnServer(req.payload, { items, include: d })
    const r = priced.result
    return Response.json({
      lines: r.lines.map((l, i) => ({
        title: l.gift ? `Подарунок: ${l.title ?? ''}` : (priced.lines[i]?.title ?? ''),
        options: l.gift ? (l.options ?? '') : (priced.lines[i]?.options ?? ''),
        price: l.price,
        quantity: l.quantity,
        total: l.total,
        discounts: l.discounts
          .filter((x) => x.amount > 0)
          .map((x) => ({ title: x.title, amount: x.amount, mine: x.id === `d${d.id}` })),
      })),
      applied: r.applied.map((a) => ({
        title: a.code ? `Промокод ${a.code}` : a.title,
        amount: a.amount,
        freeShipping: !!a.freeShipping,
        mine: a.id === `d${d.id}`,
      })),
      subtotal: r.lines.reduce((s, l) => s + l.price * l.quantity, 0),
      discountTotal: r.discountTotal,
      goods: r.goods,
      freeShipping: r.freeShipping,
      code: priced.code,
      notes: r.notes,
      hints: r.hints,
      errors: priced.errors,
      warnings: await warningsFor(req.payload, d),
    })
  },
}

export const discountAdminEndpoints: Endpoint[] = [
  stats,
  generate,
  codesInfo,
  codesCsv,
  warnings,
  preview,
]
