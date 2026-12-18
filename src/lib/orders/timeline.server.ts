// An order's «Хронологія» for the order panel (GET /api/orders/:id/manage → timeline): what happened, when and who,
// newest first. Sources: the order's own dates (created, the WayForPay answers in payment.log, refunds[],
// recovery.log calls, reviewAsk / reorder), its change-log rows (lib/orders/orderHistory.server: stage, payment,
// ТТН, note… with the staff member's name) and the SMS / Viber sent for it (sms-log by number). Orders older than the
// change-log hooks show only what they kept. A card payment WayForPay took for a cancelled order or with a wrong sum
// shows red with «гроші треба повернути»; a refund's own stage / payment row is folded into «Повернення коштів».
// Local API, two indexed reads; server only.
import type { Payload } from 'payload'

import { CHANNELS, type Channel } from '@/lib/attribution'
import { CONTACT_OUTCOMES, asLog } from '@/lib/checkout/contactLog'
import { paymentTone, stageTone } from '@/lib/checkout/options'
import { formatUAH } from '@/lib/currency'
import type { ChangeRow } from '@/lib/changeLog.server'
import type { Order } from '@/payload-types'

import type { TimelineEvent } from './timeline'

export type { TimelineEvent }

const SMS_EVENTS: Record<string, string> = {
  placed: 'замовлення прийнято',
  shipped: 'відправлено, ТТН',
  cancelled: 'скасовано',
  subscription: 'нагадування підписки',
  reorder: 'курс закінчується',
  review: 'прохання про відгук',
}
const VIA: Record<string, string> = { telegram: 'у Telegram', sms: 'SMS', email: 'листом' }
const WFP: Record<string, string> = {
  Approved: 'Оплата карткою пройшла',
  Declined: 'Оплата карткою не пройшла',
  Expired: 'Час на оплату минув',
  Pending: 'Оплата очікує підтвердження',
  InProcessing: 'Оплата обробляється',
  Refunded: 'Гроші повернуто',
  Voided: 'Оплату скасовано',
}

/** One change in words: «Етап: Нове → Підтверджене», «ТТН: 2045…», a note's added line. */
export function changeLine(c: ChangeRow): string {
  if (c.label === 'Нотатка менеджера' && 'now' in c) {
    const was = typeof c.was === 'string' ? c.was.trim() : ''
    const now = typeof c.now === 'string' ? c.now.trim() : ''
    if (was && now.startsWith(was)) return `Нотатка: ${now.slice(was.length).trim()}`
    return now ? `Нотатка: ${now}` : 'Нотатку стерто'
  }
  const empty = (s: string) => !s || s === '—'
  if (empty(c.from)) return `${c.label}: ${c.to}`
  if (empty(c.to)) return `${c.label}: прибрано (${c.from})`
  return `${c.label}: ${c.from} → ${c.to}`
}

// The stage / payment badge's tone of what it became (lib/checkout/options); bad wins over good
const toneOf = (rows: ChangeRow[]): TimelineEvent['tone'] => {
  const tones = rows.map((r) =>
    r.path === 'status'
      ? stageTone(String(r.now ?? ''))
      : r.path === 'paymentStatus'
        ? paymentTone(String(r.now ?? ''))
        : undefined,
  )
  if (tones.includes('bad')) return 'bad'
  if (tones.includes('good')) return 'good'
  return undefined
}
const near = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) < 60_000

export async function orderTimeline(payload: Payload, order: Order): Promise<TimelineEvent[]> {
  const [logs, sms] = await Promise.all([
    payload.find({
      collection: 'change-log',
      where: { and: [{ collection: { equals: 'orders' } }, { docId: { equals: order.id } }] },
      sort: '-createdAt',
      limit: 200,
      depth: 0,
      overrideAccess: true,
      select: { createdAt: true, who: true, changes: true },
    }),
    order.orderNumber
      ? payload.find({
          collection: 'sms-log',
          where: { orderNumber: { equals: order.orderNumber } },
          sort: '-createdAt',
          limit: 50,
          depth: 0,
          overrideAccess: true,
          select: { createdAt: true, event: true, status: true, provider: true, error: true },
        })
      : Promise.resolve({ docs: [] }),
  ])
  const out: TimelineEvent[] = []

  const channel = order.source?.channel as Channel | undefined
  out.push({
    at: order.createdAt,
    title: 'Замовлення оформлено',
    lines: [
      `Сума ${formatUAH(order.amount ?? 0)}`,
      channel && CHANNELS[channel] ? `Звідки: ${CHANNELS[channel]}` : '',
    ].filter(Boolean),
    who:
      order.source?.utmSource === 'manager'
        ? (order.source.utmMedium ?? 'Менеджер')
        : order.source?.utmSource === 'subscription'
          ? 'Підписка'
          : 'Покупець',
  })

  const refundTimes = (order.refunds ?? []).map((r) => r.at).filter((x): x is string => !!x)
  for (const l of logs.docs) {
    const rows = (Array.isArray(l.changes) ? l.changes : []) as ChangeRow[]
    if (!rows.length) continue
    // A refund's stage / payment change: the «Повернення коштів» line below says it
    const refundSide = rows.every((r) => r.path === 'status' || r.path === 'paymentStatus')
    if (refundSide && refundTimes.some((t) => near(t, l.createdAt))) continue
    out.push({
      at: l.createdAt,
      title: rows.length === 1 ? changeLine(rows[0]) : 'Зміни',
      lines: rows.length > 1 ? rows.map(changeLine) : undefined,
      who: l.who ?? undefined,
      tone: toneOf(rows),
    })
  }

  // WayForPay's answers; an approval already shown by its change-log row (same minute) isn't repeated
  const wfpRows = out.filter((e) => e.who === 'WayForPay').map((e) => Date.parse(e.at))
  for (const line of (order.payment?.log ?? '').split('\n')) {
    const m = /^\[([^\]]+)\]\s+[^:]+:\s+(\S+)\s*(.*)$/.exec(line.trim())
    if (!m) continue
    const [, at, tx, rest] = m
    // settle.server's own remark after «—»: the money isn't counted (wrong sum, the order already cancelled)
    const remark = rest.includes('—') ? rest.slice(rest.indexOf('—') + 1).trim() : ''
    if (remark) {
      out.push({
        at,
        title: 'Оплата карткою — гроші треба повернути',
        lines: [remark],
        who: 'WayForPay',
        tone: 'bad',
      })
      continue
    }
    if (tx === 'Approved' && wfpRows.some((t) => Math.abs(t - Date.parse(at)) < 60_000)) continue
    out.push({
      at,
      title: WFP[tx] ?? `WayForPay: ${tx}`,
      lines: rest.trim() && tx !== 'Approved' ? [rest.trim()] : undefined,
      who: 'WayForPay',
      tone: tx === 'Approved' ? 'good' : tx === 'Declined' || tx === 'Expired' ? 'bad' : undefined,
    })
  }

  for (const r of order.refunds ?? []) {
    if (!r.at) continue
    out.push({
      at: r.at,
      title: `Повернення коштів ${formatUAH(r.money ?? r.goods ?? 0)}`,
      lines: r.comment ? [r.comment] : undefined,
      who: r.by || undefined,
      tone: 'warn',
    })
  }

  for (const c of asLog(order.recovery?.log)) {
    out.push({
      at: c.at,
      title: `Дзвінок: ${CONTACT_OUTCOMES[c.outcome] ?? c.outcome}`,
      lines: c.note ? [c.note] : undefined,
    })
  }

  if (order.reviewAsk?.sentAt && VIA[order.reviewAsk.via ?? ''])
    out.push({
      at: order.reviewAsk.sentAt,
      title: `Попросили відгук ${VIA[order.reviewAsk.via ?? '']}`,
      who: 'Система',
    })
  if (order.reorder?.sentAt)
    out.push({
      at: order.reorder.sentAt,
      title: 'Нагадали, що курс закінчується',
      lines: order.reorder.code ? [`Код знижки ${order.reorder.code}`] : undefined,
      who: 'Система',
    })

  for (const s of sms.docs) {
    out.push({
      at: s.createdAt,
      title: `${s.provider?.includes('Viber') ? 'Viber / SMS' : 'SMS'} покупцю: ${SMS_EVENTS[s.event ?? ''] ?? s.event ?? ''}`,
      lines: s.status === 'failed' ? [`Не надіслано${s.error ? `: ${s.error}` : ''}`] : undefined,
      who: 'Система',
      tone: s.status === 'failed' ? 'bad' : undefined,
    })
  }

  return out
    .filter((e) => !Number.isNaN(Date.parse(e.at)))
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
}
