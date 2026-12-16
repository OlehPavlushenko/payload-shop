// The admin home's numbers (./index draws them), read with the Payload Local API (the period's orders through
// lib/orders/periodOrders.server, plain SQL on SQLite): the tasks («Потребує уваги», the
// same conditions as the orders list's tabs — collections/Orders/listQuery tabWhere), low stock, the latest orders,
// and for the chosen period (Kyiv days) against the period before: revenue (what the shop kept after refunds,
// lib/checkout/refund.server), orders, average order, paid share, revenue by day, best sellers, payments, cities,
// channels. Cancelled and refunded orders don't count. Server only.
import type { Payload } from 'payload'

import { tabWhere } from '@/collections/Orders/listQuery'
import { kyivDay, kyivMidnight } from '@/lib/analytics.server'
import { recoveryCount } from '@/lib/checkout/drafts.server'
import type { OrderLine } from '@/lib/checkout/placeOrder.server'
import { refundedSum } from '@/lib/checkout/refund.server'
import { ordersSince } from '@/lib/orders/periodOrders.server'
import { LOW_STOCK } from '@/lib/stock'
import type { Order } from '@/payload-types'

export const PERIODS = [
  { key: '1', label: 'Сьогодні', days: 1 },
  { key: '7', label: '7 днів', days: 7 },
  { key: '30', label: '30 днів', days: 30 },
  { key: '90', label: '90 днів', days: 90 },
]

const dayKey = (d: Date) => kyivDay(d)
const ordersLink = (tab: string) => `/admin/collections/orders?tab=${tab}`

export async function loadDashboard(payload: Payload, periodKey: string) {
  const period = PERIODS.find((p) => p.key === periodKey) ?? PERIODS[1]

  // Kyiv midnight of the first day of the period
  const now = new Date()
  const startOfToday = kyivMidnight(dayKey(now))
  const from = new Date(startOfToday.getTime() - (period.days - 1) * 86400_000)
  const prevFrom = new Date(from.getTime() - period.days * 86400_000)

  const [docs, attention, low, recent] = await Promise.all([
    ordersSince(payload, prevFrom.toISOString()),
    // The same conditions as the orders list's tabs, so a task's number equals its tab's
    Promise.all(
      (['new', 'failed', 'bank', 'ship', 'shipped'] as const).map((key) =>
        payload.count({ collection: 'orders', overrideAccess: true, where: tabWhere(key) }),
      ),
    ),
    payload.find({
      collection: 'products',
      where: {
        and: [
          { enableVariants: { not_equals: true } },
          { inventory: { less_than_equal: LOW_STOCK } },
          { _status: { equals: 'published' } },
        ],
      },
      sort: 'inventory',
      limit: 6,
      depth: 0,
      overrideAccess: true,
      select: { title: true, inventory: true },
    }),
    payload.find({
      collection: 'orders',
      sort: '-createdAt',
      limit: 8,
      depth: 0,
      overrideAccess: true,
      select: {
        orderNumber: true,
        amount: true,
        status: true,
        paymentStatus: true,
        contact: true,
        delivery: true,
        createdAt: true,
      },
    }),
  ])
  const [isNew, failed, bank, noWaybill, shipped] = attention.map((c) => c.totalDocs)
  const waiting = await recoveryCount(payload)
  const { totalDocs: pendingReviews } = await payload.count({
    collection: 'reviews',
    overrideAccess: true,
    where: { status: { equals: 'pending' } },
  })

  // A sale: not cancelled / refunded, and not a card or bank order whose money never came (cash on delivery counts)
  const live = (
    o: Pick<Order, 'status' | 'paymentStatus'> & { payment?: { type?: string | null } | null },
  ) =>
    o.status !== 'cancelled' &&
    o.status !== 'refunded' &&
    !(
      (o.payment?.type === 'card' || o.payment?.type === 'bank') &&
      (o.paymentStatus === 'pending' || o.paymentStatus === 'failed')
    )
  const inCur = docs.filter((o) => new Date(o.createdAt) >= from && live(o))
  const inPrev = docs.filter((o) => new Date(o.createdAt) < from && live(o))
  // What the shop kept: the paid sum minus refunded money (lib/checkout/refund.server)
  const net = (o: (typeof docs)[number]) => (o.amount ?? 0) - refundedSum(o)
  const sum = (list: typeof docs) => list.reduce((s, o) => s + net(o), 0)
  const revenue = sum(inCur)
  const prevRevenue = sum(inPrev)
  const avg = inCur.length ? revenue / inCur.length : 0
  const prevAvg = inPrev.length ? prevRevenue / inPrev.length : 0
  // Refusals of cash on delivery: of the period's cash orders that ended (received or left at the post office), the
  // share left behind — what «Накладений платіж: захист від відмов» is for
  const codEnded = docs.filter((o) => new Date(o.createdAt) >= from && o.payment?.type === 'cod')
  const refused = codEnded.filter(
    (o) => o.status === 'cancelled' && o.cancelReason === 'refused',
  ).length
  const received = codEnded.filter((o) => o.status === 'completed').length
  const refusalShare =
    refused + received ? Math.round((refused / (refused + received)) * 100) : null
  const paidShare = inCur.length
    ? Math.round(
        (inCur.filter((o) => o.paymentStatus === 'paid' || o.status === 'completed').length /
          inCur.length) *
          100,
      )
    : 0

  // Revenue by day (bars) and the period before (line)
  const days = Array.from({ length: period.days }, (_, i) =>
    dayKey(new Date(from.getTime() + i * 86400_000 + 3600_000)),
  )
  const byDay = (list: typeof docs, shift: number) => {
    const m = new Map<string, number>()
    for (const o of list) {
      const k = dayKey(new Date(new Date(o.createdAt).getTime() + shift))
      m.set(k, (m.get(k) ?? 0) + net(o))
    }
    return days.map((d) => m.get(d) ?? 0)
  }
  const series = byDay(inCur, 0)
  const prevSeries = byDay(inPrev, period.days * 86400_000)
  const max = Math.max(1, ...series, ...prevSeries)

  // Best sellers, payments, cities
  const top = new Map<string, { title: string; qty: number; sum: number }>()
  const pays = new Map<string, number>()
  const cities = new Map<string, number>()
  for (const o of inCur) {
    for (const l of (o.lines ?? []) as OrderLine[]) {
      const k = `${l.product}:${l.variant ?? ''}`
      const t = top.get(k) ?? {
        title: l.options ? `${l.title} (${l.options})` : l.title,
        qty: 0,
        sum: 0,
      }
      t.qty += l.quantity
      t.sum += l.price * l.quantity
      top.set(k, t)
    }
    const p = o.payment?.type ?? 'cod'
    pays.set(p, (pays.get(p) ?? 0) + 1)
    const c = (o.delivery?.city ?? '')
      .replace(/^(м\.|с\.|смт\.?)\s*/i, '')
      .split(',')[0]
      .trim()
    if (c) cities.set(c, (cities.get(c) ?? 0) + 1)
  }
  const channels = new Map<string, { key: string; n: number; sum: number }>()
  for (const o of inCur) {
    const k = o.source?.channel ?? 'direct'
    const c = channels.get(k) ?? { key: k, n: 0, sum: 0 }
    c.n++
    c.sum += net(o)
    channels.set(k, c)
  }
  const channelList = [...channels.values()].sort((a, b) => b.sum - a.sum)
  const topList = [...top.values()].sort((a, b) => b.qty - a.qty).slice(0, 6)
  const cityList = [...cities.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6)

  const tasks = [
    {
      n: isNew,
      label: 'Нові — подзвонити й підтвердити',
      href: ordersLink('new'),
      tone: 'warn',
    },
    {
      n: failed,
      label: 'Оплата карткою не пройшла',
      href: ordersLink('failed'),
      tone: 'bad',
    },
    {
      n: bank,
      label: 'Чекають переказу на рахунок',
      href: ordersLink('bank'),
      tone: 'warn',
    },
    {
      n: noWaybill,
      label: 'Підтверджені без ТТН — зібрати й відправити',
      href: ordersLink('ship'),
      tone: 'warn',
    },
    {
      n: pendingReviews,
      label: 'Відгуки на перевірці',
      href: '/admin/collections/reviews?where[or][0][and][0][status][equals]=pending',
      tone: 'warn',
    },
    {
      n: shipped,
      label: 'У дорозі',
      href: ordersLink('shipped'),
      tone: 'muted',
    },
    // Unfinished checkouts are information (the buyer may come back), not a manager's job: neutral, not counted
    {
      n: waiting,
      label: 'Незавершені оформлення',
      href: '/admin/recovery',
      tone: 'muted',
    },
  ]
  // «N справ чекають на вас» counts only jobs (tone warn / bad), not «У дорозі» or unfinished checkouts
  const urgent = tasks.filter((t) => t.tone !== 'muted').reduce((s, t) => s + t.n, 0)

  return {
    refused,
    refusalShare,
    avg,
    channelList,
    cityList,
    days,
    inCur,
    inPrev,
    low,
    max,
    paidShare,
    pays,
    period,
    prevAvg,
    prevRevenue,
    prevSeries,
    recent,
    revenue,
    series,
    tasks,
    topList,
    urgent,
  }
}
