// «Результати» of the discounts (GET /api/discounts/stats?days=90, admins and content managers): per discount — uses
// (orders), revenue (goods after discounts, minus refunds; cancelled orders aside), the discount's cost, the average
// order with it against those without it, the share of buyers' first orders. Part of lib/discounts/adminEndpoints.
// Payload Local API, lib/discounts/lineValues.
import type { Endpoint, Payload } from 'payload'

import { can } from '@/access/roles'
import { fail } from '@/lib/api.server'
import type { Order } from '@/payload-types'

import { lineValues } from './lineValues'

const deny = () => fail('Лише для адміністраторів', 403)

export type DiscountStats = {
  uses: number
  revenue: number
  cost: number
  aov: number
  aovWithout: number
  newShare: number
}

async function statsFor(payload: Payload, days: number) {
  const since = new Date(Date.now() - days * 86400000).toISOString()
  const { docs } = (await payload.find({
    collection: 'orders',
    where: {
      and: [{ createdAt: { greater_than_equal: since } }, { status: { not_equals: 'cancelled' } }],
    },
    pagination: false,
    depth: 0,
    overrideAccess: true,
    select: {
      lines: true,
      totals: true,
      refunds: true,
      contact: true,
      createdAt: true,
      status: true,
    },
  })) as unknown as { docs: Order[] }
  // First orders by phone (all time): an order in the period is a buyer's first when it is their earliest one in the
  // period and the phone has no order before it — only this period's phones are looked up, not every order
  const firstByPhone = new Map<string, number>()
  for (const o of [...docs].sort((x, y) => x.createdAt.localeCompare(y.createdAt) || x.id - y.id)) {
    const ph = o.contact?.phone ?? ''
    if (ph && o.status !== 'cancelled' && !firstByPhone.has(ph)) firstByPhone.set(ph, o.id)
  }
  const phones = [...firstByPhone.keys()]
  for (let i = 0; i < phones.length; i += 500) {
    const { docs: before } = (await payload.find({
      collection: 'orders',
      where: {
        and: [
          { 'contact.phone': { in: phones.slice(i, i + 500) } },
          { createdAt: { less_than: since } },
          { status: { not_equals: 'cancelled' } },
        ],
      },
      pagination: false,
      depth: 0,
      overrideAccess: true,
      select: { contact: true },
    })) as unknown as { docs: Order[] }
    for (const o of before) firstByPhone.delete(o.contact?.phone ?? '')
  }

  // Per discount key (its id, or «code:NAME» for orders before the engine)
  const out: Record<string, { uses: number; revenue: number; cost: number; firsts: number }> = {}
  let without = { n: 0, sum: 0 }
  for (const o of docs) {
    const goods = lineValues(o).reduce((s, v) => s + v, 0)
    const refunded = (o.refunds ?? []).reduce((s, r) => s + (r.goods ?? 0), 0)
    const value = Math.max(0, goods - refunded)
    const applied = (Array.isArray(o.totals?.applied) ? o.totals.applied : []) as {
      id?: string
      amount?: number
    }[]
    const mine = applied.filter((a) => typeof a.id === 'string' && /^d\d+$/.test(a.id))
    // Older orders: the code by name
    if (!mine.length && o.totals?.discountCode)
      mine.push({ id: `code:${o.totals.discountCode}`, amount: o.totals.discount ?? 0 })
    if (!mine.length) {
      without = { n: without.n + 1, sum: without.sum + value }
      continue
    }
    for (const a of mine) {
      const key = a.id!.startsWith('code:') ? a.id! : a.id!.slice(1)
      const s = (out[key] ??= { uses: 0, revenue: 0, cost: 0, firsts: 0 })
      s.uses++
      s.revenue += value
      s.cost += a.amount ?? 0
      if (firstByPhone.get(o.contact?.phone ?? '') === o.id) s.firsts++
    }
  }
  return { out, aovWithout: without.n ? Math.round(without.sum / without.n) : 0 }
}

export const stats: Endpoint = {
  path: '/stats',
  method: 'get',
  handler: async (req) => {
    if (!can(req.user, 'content')) return deny()
    const days = Math.min(
      3650,
      Math.max(1, Number(new URL(req.url ?? 'http://x').searchParams.get('days')) || 90),
    )
    const { out, aovWithout } = await statsFor(req.payload, days)
    // Legacy rows by code name → the discount's id
    const { docs: discounts } = await req.payload.find({
      collection: 'discounts',
      pagination: false,
      depth: 0,
      overrideAccess: true,
      select: { code: true },
    })
    const byCode = new Map(discounts.map((d) => [`code:${d.code}`, d.id]))
    const sums: Record<number, { uses: number; revenue: number; cost: number; firsts: number }> = {}
    for (const [key, s] of Object.entries(out)) {
      const id = key.startsWith('code:') ? byCode.get(key) : Number(key)
      if (!id) continue
      const r = (sums[id] ??= { uses: 0, revenue: 0, cost: 0, firsts: 0 })
      r.uses += s.uses
      r.revenue += s.revenue
      r.cost += s.cost
      r.firsts += s.firsts
    }
    const result: Record<number, DiscountStats> = {}
    for (const [id, r] of Object.entries(sums))
      result[Number(id)] = {
        uses: r.uses,
        revenue: r.revenue,
        cost: r.cost,
        aov: r.uses ? Math.round(r.revenue / r.uses) : 0,
        aovWithout,
        newShare: r.uses ? r.firsts / r.uses : 0,
      }
    return Response.json(
      { days, aovWithout, stats: result },
      { headers: { 'Cache-Control': 'private, no-store' } },
    )
  },
}
