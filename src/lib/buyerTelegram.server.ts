// The buyer's order status in Telegram (server only; free, no email needed): the thank-you page shows
// t.me/<bot>?start=o<number>_<sig> (sig = HMAC of the order's secret token with PAYLOAD_SECRET, so nobody can
// subscribe to someone else's order). The bot has no webhook: linkBuyers() reads the waiting «/start …» messages
// (getUpdates) when the page asks (/next/checkout/telegram), when a manager connects, and before any status
// message — keeps the chat on the order (contact.telegramChat) and answers with the order's state now.
// orderTelegramHook (orders afterChange) then sends what changed: the goods edited, paid, confirmed, shipped with the ТТН and
// tracking, received, cancelled, the fiscal receipt. The first message and «склад змінено» list the goods. The same read also links product watches (lib/productWatch.server)
// and brings managers' replies to the site chat (lib/chat.server).
// Public pages poll through linkBuyersThrottled (one Telegram read per 2 s at most). tellBuyer: a message with link buttons
// to a buyer chat already known (subscription reminders).
// Uses notify.server (tg, BOT), lib/http.server, the Payload Local API. OUTBOUND_OFF=1 (smoke tests): no bot link,
// and every Telegram call is blocked in notify.server tg.
import { createHmac } from 'node:crypto'
import type { CollectionAfterChangeHook, Payload } from 'payload'

import type { Order } from '@/payload-types'

import { formatUAH } from './currency'
import { siteUrl } from './checkout/drafts.server'
import { PAYMENTS, stageLabel, type PaymentType } from './checkout/options'
import { thankYouPath, type OrderLine } from './checkout/placeOrder.server'
import { timingSafeEqualStr } from './http.server'
import { BOT, forgetOldUpdates, outboundOff, tg } from './notify.server'
import { esc } from './html'
import { cashDue } from '@/lib/checkout/stageRules'

const SKIP = 'buyerTelegramSkip'

const sig = (o: Pick<Order, 'orderNumber' | 'accessToken'>) =>
  createHmac('sha256', process.env.PAYLOAD_SECRET ?? '')
    .update(`${o.orderNumber}:${o.accessToken}`)
    .digest('base64url')
    .slice(0, 16)

let botName: string | null = null
async function bot() {
  if (!BOT() || outboundOff()) return null
  if (!botName)
    botName =
      ((await tg('getMe').catch(() => null))?.result?.username as string | undefined) ?? null
  return botName
}

/** The link for the thank-you page; null when the shop has no bot. */
export async function buyerTelegramLink(order: Order) {
  const name = await bot()
  return name && order.accessToken
    ? `https://t.me/${name}?start=o${order.orderNumber}_${sig(order)}`
    : null
}

const httpsOnly = (url: string) => /^https:\/\//.test(url) && !/localhost|127\.0\.0\.1/.test(url)
const trackOf = (o: Order) =>
  o.delivery?.waybill && o.delivery?.carrier === 'np' && o.status === 'shipped'
    ? `https://novaposhta.ua/tracking/${encodeURIComponent(o.delivery.waybill)}`
    : null

/** One message to the buyer's chat: the lines, and buttons to the order page, tracking and the receipt. */
async function send(order: Order, lines: string[]) {
  const chat = order.contact?.telegramChat
  if (!chat) return
  const page = `${siteUrl()}${thankYouPath(order)}`
  const all: [string, string | null | undefined][] = [
    ['Замовлення', page],
    ['Відстежити посилку', trackOf(order)],
    ['Фіскальний чек', order.payment?.receiptUrl],
  ]
  const buttons = all.filter((b): b is [string, string] => !!b[1] && httpsOnly(b[1]))
  const text = [...lines, ...(httpsOnly(page) ? [] : ['', `Замовлення: ${esc(page)}`])].join('\n')
  await tg('sendMessage', {
    chat_id: chat,
    text,
    parse_mode: 'HTML',
    link_preview_options: { is_disabled: true },
    ...(buttons.length
      ? { reply_markup: { inline_keyboard: buttons.map(([t, url]) => [{ text: t, url }]) } }
      : {}),
  })
}

/** What the buyer pays for: «• Forward × 1 — 303 ₴», at most 8 rows, then «…і ще N». */
function goodsLines(o: Order) {
  const all = (o.lines ?? []) as OrderLine[]
  const rows = all.slice(0, 8).map((l) => {
    const name = l.options ? `${l.title} (${l.options})` : l.title
    return `• ${esc(name)} × ${l.quantity} — ${esc(formatUAH(l.price * l.quantity))}`
  })
  if (all.length > 8) rows.push(`…і ще ${all.length - 8}`)
  return rows
}

/** Where the order is now, for the first message after subscribing. */
function stateLines(o: Order) {
  const payLabel = PAYMENTS[(o.payment?.type ?? 'cod') as PaymentType]?.label
  return [
    ...goodsLines(o),
    '',
    `Етап: <b>${esc(stageLabel(o.status))}</b>`,
    `Сума: <b>${esc(formatUAH(o.amount ?? 0))}</b>${payLabel ? ` · ${esc(payLabel)}` : ''}${o.paymentStatus === 'paid' ? ' · оплачено' : ''}`,
    ...(o.delivery?.summary ? [`Доставка: ${esc(o.delivery.summary)}`] : []),
    ...(o.delivery?.waybill ? [`ТТН: <code>${esc(o.delivery.waybill)}</code>`] : []),
  ]
}

type Update = {
  update_id: number
  message?: { date?: number; text?: string; chat?: { id: number } }
}
let running: Promise<number[]> | null = null

/** Links the buyers who pressed Start (in these updates, or freshly read); returns the order numbers linked now. */
export function linkBuyers(payload: Payload, updates?: Update[]): Promise<number[]> {
  if (!BOT()) return Promise.resolve([])
  // One reading at a time: a second caller waits for the same answer (no welcome sent twice)
  if (!updates && running) return running
  const job = (async () => {
    let list = updates
    if (!list) {
      list =
        (await tg<Update[]>('getUpdates', { allowed_updates: ['message'], timeout: 0 })).result ??
        []
      void forgetOldUpdates(list)
    }
    // Product «Повідомити в Telegram» starts arrive in the same updates (lib/productWatch.server)
    await (
      await import('./productWatch.server')
    )
      .linkWatchers(payload, list)
      .catch((e) => payload.logger.error(`watch link: ${(e as Error).message}`))
    // Managers' replies to the site chat (lib/chat.server)
    if ((await import('./features')).featureOn('chat'))
      await (
        await import('./chat.server')
      )
        .linkChatReplies(payload, list as never)
        .catch((e) => payload.logger.error(`chat replies: ${(e as Error).message}`))
    const linked: number[] = []
    for (const u of list) {
      const m = u.message?.text?.match(/^\/start o(\d+)_([\w-]{16})$/)
      const chat = u.message?.chat?.id
      if (!m || !chat) continue
      const { docs } = await payload.find({
        collection: 'orders',
        where: { orderNumber: { equals: Number(m[1]) } },
        limit: 1,
        depth: 0,
        overrideAccess: true,
      })
      const order = docs[0]
      if (
        !order ||
        !timingSafeEqualStr(sig(order), m[2]) ||
        order.contact?.telegramChat === String(chat)
      )
        continue
      const next = await payload.update({
        collection: 'orders',
        id: order.id,
        overrideAccess: true,
        depth: 0,
        data: { contact: { ...order.contact, telegramChat: String(chat) } },
        context: { [SKIP]: true },
      })
      await send(next, [
        `✅ <b>Замовлення №${order.orderNumber}</b>`,
        'Тут з’являтимуться підтвердження, фіскальний чек і номер ТТН.',
        '',
        ...stateLines(next),
      ])
      linked.push(order.orderNumber!)
    }
    return linked
  })()
  if (!updates) {
    running = job
    void job.finally(() => (running = null)).catch(() => {})
  }
  return job
}

let polledAt = 0
let lastPoll: Promise<number[]> | null = null

/** linkBuyers for public pages (polling): Telegram is read at most once per 2 s, callers in between share that read. */
export function linkBuyersThrottled(payload: Payload): Promise<number[]> {
  if (running) return running
  if (lastPoll && Date.now() - polledAt < 2000) return lastPoll
  polledAt = Date.now()
  lastPoll = linkBuyers(payload).catch(() => [])
  return lastPoll
}

/** What changed between two versions of an order, as lines for the buyer. */
function changes(prev: Order, o: Order) {
  const out: string[] = []
  const ttn = o.delivery?.waybill
  if (o.status === 'cancelled' && prev.status !== 'cancelled')
    return ['❌ Замовлення скасовано. Якщо це помилка — напишіть нам.']
  // A refund (lib/checkout/refund.server): how much and how
  const refunds = o.refunds ?? []
  if (refunds.length > (prev.refunds?.length ?? 0)) {
    const r = refunds[refunds.length - 1]
    const back = [
      (r.money ?? 0) > 0
        ? `${esc(formatUAH(r.money ?? 0))}${r.method === 'card' ? ' на картку' : ''}`
        : '',
      (r.gift ?? 0) > 0 ? `${esc(formatUAH(r.gift ?? 0))} на сертифікат` : '',
      (r.bonus ?? 0) > 0 ? `${Math.round((r.bonus ?? 0) / 100)} бонусів` : '',
    ].filter(Boolean)
    out.push(`💸 Повернули кошти: <b>${back.join(' + ') || '—'}</b>.`)
  }
  // The goods changed after the call (lib/checkout/editOrder.server)
  const goods = (x: Order) =>
    JSON.stringify(
      ((x.lines ?? []) as OrderLine[]).map((l) => [l.product, l.variant ?? null, l.quantity]),
    )
  if (goods(o) !== goods(prev))
    out.push(
      '✏️ Склад замовлення змінено:',
      ...goodsLines(o),
      `До сплати: <b>${esc(formatUAH(o.amount ?? 0))}</b>.`,
    )
  if (o.paymentStatus === 'paid' && prev.paymentStatus !== 'paid')
    out.push(`💳 Оплату отримали: <b>${esc(formatUAH(o.amount ?? 0))}</b>.`)
  if (o.status === 'confirmed' && prev.status === 'processing')
    out.push('✅ Замовлення підтверджене — збираємо посилку.')
  if (ttn && ttn !== prev.delivery?.waybill) {
    out.push(`🚚 Відправили! ТТН: <code>${esc(ttn)}</code>`)
    if (cashDue(o) > 0) out.push(`При отриманні сплатіть <b>${esc(formatUAH(cashDue(o)))}</b>.`)
  }
  if (o.status === 'completed' && prev.status !== 'completed')
    out.push('📦 Посилку отримано. Дякуємо за покупку!')
  if (o.payment?.receiptUrl && o.payment.receiptUrl !== prev.payment?.receiptUrl)
    out.push('🧾 Фіскальний чек готовий — кнопка нижче.')
  return out
}

/** Orders afterChange: tells the subscribed buyer what changed. Never throws. */
export const orderTelegramHook: CollectionAfterChangeHook<Order> = ({
  doc,
  previousDoc,
  operation,
  req,
  context,
}) => {
  if (operation !== 'update' || context?.[SKIP] || !BOT() || !previousDoc) return doc
  const lines = changes(previousDoc, doc)
  if (!lines.length) return doc
  void (async () => {
    let order = doc
    if (!order.contact?.telegramChat) {
      // Pressed Start but nobody read it yet: link now (the welcome then shows the new state)
      if ((await linkBuyers(req.payload)).includes(order.orderNumber!)) return
      order = await req.payload.findByID({
        collection: 'orders',
        id: doc.id,
        depth: 0,
        overrideAccess: true,
      })
      if (!order.contact?.telegramChat) return
    }
    await send(order, [`<b>Замовлення №${order.orderNumber}</b>`, ...lines])
  })().catch((e) =>
    req.payload.logger.error(`buyer telegram №${doc.orderNumber}: ${(e as Error).message}`),
  )
  return doc
}

/** A message to a buyer's chat with link buttons (subscription reminders, lib/subscriptions.server). Never throws;
 * true when Telegram took it. Links that aren't public https become text lines (Telegram refuses them as buttons). */
export async function tellBuyer(
  chat: string | number,
  lines: string[],
  buttons: [string, string][] = [],
) {
  if (!BOT() || !chat) return false
  const ok = buttons.filter(([, url]) => httpsOnly(url))
  const asText = buttons
    .filter(([, url]) => !httpsOnly(url))
    .map(([t, url]) => `${esc(t)}: ${esc(url)}`)
  const r = await tg('sendMessage', {
    chat_id: chat,
    text: [...lines, ...(asText.length ? ['', ...asText] : [])].join('\n'),
    parse_mode: 'HTML',
    link_preview_options: { is_disabled: true },
    ...(ok.length
      ? { reply_markup: { inline_keyboard: ok.map(([t, url]) => [{ text: t, url }]) } }
      : {}),
  }).catch(() => null)
  return !!r?.ok
}
