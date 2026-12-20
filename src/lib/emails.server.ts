// The shop's emails (server only), sent through Payload's email adapter (payload.config: SMTP_* env vars; without
// them a test Ethereal inbox, and each email is also saved to data/emails/*.html to open in a browser):
// - orderPlaced: to the buyer — «Замовлення №… прийнято»: the lines, totals, delivery, payment (bank details for a
//   transfer), a button to the order page; sent when the order is made (a card order: once it is paid);
// - orderShipped: to the buyer — «Замовлення №… відправлено» with the ТТН and a tracking link;
// - orderCancelled: to the buyer — «Замовлення №… скасовано» (orderCancelledHook, orders afterChange; not for a card
//   order never paid: that buyer never got «прийнято»);
// - managerNewOrder: to the managers' addresses (CheckoutSettings notify.emails);
// - giftCardLetter: to a certificate's recipient — the code, the sum, until when, the buyer's wishes;
// - orderRefunded: to the buyer — «Ми повернули кошти»: what, how much and how (card, certificate, bonuses).
// - buyerLetter: a short letter with a button (subscription reminders, lib/subscriptionRemind.server).
// Inline-styled HTML tables (email clients ignore stylesheets), the shop's green, Ukrainian. Never throws.
// OUTBOUND_OFF=1 (smoke tests): nothing is sent, the would-be letter is only logged (notify.server outboundOff).
import { orderComposition, subSummary, type CompLine } from '@/lib/orders/composition'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { CollectionAfterChangeHook, Payload } from 'payload'

import type { GiftCard, Order } from '@/payload-types'
import { formatUAH } from '@/lib/currency'

import { PAYMENTS, type PaymentType } from './checkout/options'
import { siteUrl } from './checkout/drafts.server'
import { thankYouPath } from './checkout/orderPay.server'
import { esc } from './html'
import { logBlocked, outboundOff } from './notify.server'
import { cashDue } from '@/lib/checkout/stageRules'

const GREEN = '#507b49'
const INK = '#1f3320'
const MUTED = '#6b7468'

async function shop(payload: Payload) {
  const footer = await payload
    .findGlobal({ slug: 'footer', depth: 0, overrideAccess: true })
    .catch(() => null)
  const contacts = (
    footer as { contacts?: { phone?: string | null; email?: string | null } } | null
  )?.contacts
  return {
    name: process.env.SITE_NAME || 'Магазин',
    phone: contacts?.phone ?? '',
    email: contacts?.email ?? '',
  }
}

function layout(s: Awaited<ReturnType<typeof shop>>, title: string, body: string) {
  return `<!doctype html><html lang="uk"><body style="margin:0;background:#f4f2ec;font-family:Arial,Helvetica,sans-serif;color:${INK}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f2ec;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:14px;overflow:hidden">
<tr><td style="background:${GREEN};padding:18px 28px;color:#fff;font-size:20px;font-weight:bold">${esc(s.name)}</td></tr>
<tr><td style="padding:28px">
<h1 style="margin:0 0 14px;font-size:22px;line-height:1.3;color:${INK}">${esc(title)}</h1>
${body}
</td></tr>
<tr><td style="padding:18px 28px;background:#f8f7f3;color:${MUTED};font-size:12px;line-height:1.6">
${footerLine(s)}
</td></tr></table></td></tr></table></body></html>`
}

const p = (html: string, muted = false) =>
  `<p style="margin:0 0 12px;font-size:15px;line-height:1.55;color:${muted ? MUTED : INK}">${html}</p>`
const button = (href: string, label: string) =>
  `<p style="margin:20px 0 4px"><a href="${esc(href)}" style="display:inline-block;background:${GREEN};color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:bold;font-size:15px">${esc(label)}</a></p>`

function linesTable(order: Order) {
  const comp = orderComposition(order)
  const BADGE: Record<string, string> = {
    sub: `background:#eaf3e8;color:${GREEN}`,
    gift: 'background:#fbeaea;color:#b03a2e',
    sale: 'background:#fbeaea;color:#b03a2e',
    volume: 'background:#f1efe8;color:#5c685a',
  }
  const line = (l: CompLine, wrap = false) => `<tr>
<td style="padding:10px 0;border-bottom:1px solid #eee;width:56px">${l.image ? `<img src="${esc(l.image.startsWith('http') ? l.image : siteUrl() + l.image)}" width="48" height="48" alt="" style="border-radius:8px;display:block;object-fit:cover">` : ''}</td>
<td style="padding:10px 8px;border-bottom:1px solid #eee;font-size:14px">${esc(l.title)}${l.options ? `<br><span style="color:${MUTED};font-size:12px">${esc(l.options)}</span>` : ''}<br><span style="color:${MUTED};font-size:12px">${wrap ? 'Пакування · ' : ''}${l.quantity} × ${esc(formatUAH(l.price))}</span>${l.badges.map((x) => `<br><span style="display:inline-block;margin-top:4px;padding:2px 8px;border-radius:10px;font-size:11px;font-weight:bold;${BADGE[x.tone]}">${esc(x.label)}${x.amount ? ` −${esc(formatUAH(x.amount))}` : ''}</span>`).join('')}</td>
<td align="right" style="padding:10px 0;border-bottom:1px solid #eee;font-size:14px;white-space:nowrap">${l.final < l.gross ? `<s style="color:${MUTED};font-size:12px">${esc(formatUAH(l.gross))}</s><br>` : ''}${esc(formatUAH(l.final))}</td></tr>`
  const rows = comp.groups
    .map((g) => {
      if (g.kind === 'subscription') {
        const sum = subSummary(g)
        const head = `<tr><td colspan="3" style="padding:14px 0 2px;font-size:14px;font-weight:bold;color:${INK}">↻ ${esc(sum.title)}${g.percent ? ` <span style="font-weight:normal;color:${GREEN}">· −${g.percent}% за підписку</span>` : ''}</td></tr>
<tr><td colspan="3" style="padding:0 0 4px;font-size:12px;line-height:1.5;color:${MUTED}">${esc(sum.note)}</td></tr>`
        return head + g.lines.map((l) => line(l)).join('')
      }
      const head =
        g.kind === 'set' || comp.groups.length > 1
          ? `<tr><td colspan="3" style="padding:14px 0 4px;font-size:14px;font-weight:bold;color:${INK}">${esc(g.title)}${g.kind === 'set' && g.percent ? ` <span style="font-weight:normal;color:${GREEN}">· −${g.percent}% на набір</span>` : ''}</td></tr>`
          : ''
      const card = g.card
        ? `<tr><td colspan="3" style="padding:6px 0;font-size:13px;font-style:italic;color:${MUTED}">Листівка: «${esc(g.card)}»</td></tr>`
        : ''
      return head + g.lines.map((l) => line(l)).join('') + (g.wrap ? line(g.wrap, true) : '') + card
    })
    .join('')
  const row = (k: string, v: string, bold = false) =>
    `<tr><td colspan="2" style="padding:6px 0;font-size:${bold ? 16 : 14}px;${bold ? 'font-weight:bold' : `color:${MUTED}`}">${k}</td><td align="right" style="padding:6px 0;font-size:${bold ? 18 : 14}px;${bold ? 'font-weight:bold' : ''};white-space:nowrap">${v}</td></tr>`
  const t = order.totals
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 16px">${rows}
${row('Товари', esc(formatUAH(t?.subtotal ?? 0)))}
${comp.rows.map((r) => row(esc(r.label), `−${esc(formatUAH(r.amount))}`)).join('')}
${(t?.bonusSpent ?? 0) > 0 ? row('Оплачено бонусами', `−${esc(formatUAH(t!.bonusSpent!))}`) : ''}
${(t?.giftCard ?? 0) > 0 ? row(`Подарунковий сертифікат ${esc(t?.giftCardCode)}`, `−${esc(formatUAH(t!.giftCard!))}`) : ''}
${row('Доставка', order.delivery?.free ? 'Безкоштовно' : 'За тарифами перевізника')}
${row('Разом', esc(formatUAH(order.amount ?? 0)), true)}</table>`
}

/** Kept on one line (a phone number, an address) */
const nowrap = (html: string) => `<span style="white-space:nowrap">${html}</span>`

/** The footer: name · phone · e-mail · the site as a link without «https://» (each piece unbroken) */
function footerLine(s: { name: string; phone?: string | null; email?: string | null }) {
  const site = siteUrl()
  return [
    esc(s.name),
    s.phone
      ? `<a href="tel:${esc(s.phone.replace(/[^\d+]/g, ''))}" style="color:inherit;text-decoration:none">${esc(s.phone)}</a>`
      : '',
    s.email ? `<a href="mailto:${esc(s.email)}" style="color:inherit">${esc(s.email)}</a>` : '',
    `<a href="${esc(site)}" style="color:inherit">${esc(site.replace(/^https?:\/\//, ''))}</a>`,
  ]
    .filter(Boolean)
    .map(nowrap)
    .join(' · ')
}

function infoBlock(order: Order) {
  const type = (order.payment?.type ?? 'cod') as PaymentType
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8f7f3;border-radius:10px;margin:0 0 8px"><tr><td style="padding:14px 16px;font-size:14px;line-height:1.6">
<b>Доставка:</b> ${esc(order.delivery?.summary)}<br>
<b>Отримувач:</b> ${esc(order.contact?.fullName)}, ${nowrap(esc(order.contact?.phone))}<br>
<b>Оплата:</b> ${esc(PAYMENTS[type]?.label)}
</td></tr></table>`
}

async function send(payload: Payload, to: string | string[], subject: string, html: string) {
  try {
    const list = (Array.isArray(to) ? to : [to]).filter((e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e))
    if (!list.length) return false
    if (outboundOff()) {
      logBlocked(`email «${subject}» to ${list.length} address(es)`)
      return true
    }
    await payload.sendEmail({ to: list.join(', '), subject, html })
    // No SMTP yet: a copy in data/emails/ (git-ignored) to open in a browser
    if (!process.env.SMTP_HOST) {
      const dir = path.resolve('data/emails')
      await mkdir(dir, { recursive: true })
      const file = path.join(dir, `${new Date().toISOString().replace(/[:.]/g, '-')}.html`)
      await writeFile(file, html)
      payload.logger.info(`Email «${subject}» to ${list.join(', ')} → ${file}`)
    }
    return true
  } catch (e) {
    payload.logger.error(`email «${subject}»: ${(e as Error).message}`)
    return false
  }
}

/** «Замовлення №… прийнято» to the buyer (needs an email on the order). */
export async function orderPlaced(payload: Payload, order: Order) {
  if (!order.customerEmail) return
  const s = await shop(payload)
  const type = order.payment?.type
  let extra = ''
  if (type === 'bank') {
    const cs = await payload.findGlobal({
      slug: 'checkout-settings',
      depth: 0,
      overrideAccess: true,
    })
    extra = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e5e2d8;border-radius:10px;margin:0 0 16px"><tr><td style="padding:14px 16px;font-size:14px;line-height:1.7">
<b>Реквізити для оплати</b><br>Отримувач: ${esc(cs.bank?.receiver)}<br>IBAN: ${esc(cs.bank?.iban)}<br>ЄДРПОУ / ІПН: ${esc(cs.bank?.code)}<br>
Сума: <b>${esc(formatUAH(order.amount ?? 0))}</b><br>Призначення: Оплата замовлення №${order.orderNumber}
${cs.bank?.note ? `<br><span style="color:#bc4749">${esc(cs.bank.note)}</span>` : ''}</td></tr></table>`
  }
  const intro = order.gift?.recipientEmail
    ? 'Оплату отримали.'
    : type === 'card'
      ? 'Оплату отримали — готуємо посилку до відправлення.'
      : type === 'bank'
        ? 'Залишилось оплатити за реквізитами нижче — відправимо, щойно надійдуть кошти.'
        : order.delivery?.method === 'courier'
          ? 'Оплата — кур’єру при отриманні.'
          : 'Оплата — при отриманні посилки.'
  const call = order.gift?.recipientEmail
    ? `Сертифікат надіслано на ${order.gift.recipientEmail}.`
    : order.contact?.dontCall
      ? 'Не телефонуватимемо — надішлемо номер ТТН, коли відправимо.'
      : 'Менеджер зателефонує, щоб підтвердити замовлення.'
  const html = layout(
    s,
    `Дякуємо! Замовлення №${order.orderNumber} прийнято`,
    p(`${esc(intro)} ${esc(call)}`) +
      extra +
      linesTable(order) +
      infoBlock(order) +
      button(`${siteUrl()}${thankYouPath(order)}`, 'Переглянути замовлення'),
  )
  await send(
    payload,
    order.customerEmail,
    `Замовлення №${order.orderNumber} прийнято — ${s.name}`,
    html,
  )
}

/** «Замовлення №… відправлено» with the ТТН (needs an email and a waybill). */
export async function orderShipped(payload: Payload, order: Order) {
  const ttn = order.delivery?.waybill
  if (!order.customerEmail || !ttn) return
  const s = await shop(payload)
  const track =
    order.delivery?.carrier === 'np'
      ? `https://novaposhta.ua/tracking/${encodeURIComponent(ttn)}`
      : null
  const html = layout(
    s,
    `Замовлення №${order.orderNumber} відправлено`,
    p(`Посилка вже в дорозі. Номер ТТН: <b style="font-size:17px">${esc(ttn)}</b>`) +
      p(esc(order.delivery?.summary ?? ''), true) +
      (cashDue(order) > 0
        ? p(`При отриманні сплатіть <b>${esc(formatUAH(cashDue(order)))}</b> (накладений платіж).`)
        : '') +
      (track ? button(track, 'Відстежити посилку') : ''),
  )
  await send(
    payload,
    order.customerEmail,
    `Замовлення №${order.orderNumber} відправлено — ТТН ${ttn}`,
    html,
  )
}

/** «Замовлення №… скасовано» to the buyer (needs an email). */
export async function orderCancelled(payload: Payload, order: Order) {
  if (!order.customerEmail) return
  const s = await shop(payload)
  // Money taken: a paid order, or a cash order's card prepayment
  const paid =
    (order.paymentStatus === 'paid' && order.payment?.type !== 'cod') ||
    (order.payment?.prepaid ?? 0) > 0
  const html = layout(
    s,
    `Замовлення №${order.orderNumber} скасовано`,
    p('Ми скасували це замовлення, посилку не відправлятимемо.') +
      (paid ? p('Якщо ви вже оплатили — повернемо кошти, про це надішлемо окремий лист.') : '') +
      p(
        'Якщо це помилка або хочете оформити замовлення знову — просто дайте відповідь на цей лист.',
        true,
      ) +
      linesTable(order) +
      button(siteUrl(), 'Перейти до магазину'),
  )
  await send(
    payload,
    order.customerEmail,
    `Замовлення №${order.orderNumber} скасовано — ${s.name}`,
    html,
  )
}

/** Orders afterChange: the «скасовано» letter once the order turns cancelled. Never throws. */
export const orderCancelledHook: CollectionAfterChangeHook<Order> = ({
  doc,
  previousDoc,
  operation,
  req,
}) => {
  if (
    operation !== 'update' ||
    !previousDoc ||
    doc.status !== 'cancelled' ||
    previousDoc.status === 'cancelled'
  )
    return doc
  // A card order that was never paid: the buyer got no «прийнято», so no «скасовано» either
  if (doc.payment?.type === 'card' && doc.paymentStatus !== 'paid') return doc
  void orderCancelled(req.payload, doc).catch((e) =>
    req.payload.logger.warn(`email cancel №${doc.orderNumber}: ${(e as Error).message}`),
  )
  return doc
}

/** «Нове замовлення» to the managers' addresses. */
export async function managerNewOrder(payload: Payload, order: Order) {
  const cs = await payload.findGlobal({ slug: 'checkout-settings', depth: 0, overrideAccess: true })
  const to = String(cs.notify?.emails ?? '')
    .split(/[,\s]+/)
    .filter(Boolean)
  if (!to.length) return
  const s = await shop(payload)
  const html = layout(
    s,
    `Нове замовлення №${order.orderNumber} · ${formatUAH(order.amount ?? 0)}`,
    linesTable(order) +
      infoBlock(order) +
      (order.contact?.comment ? p(`💬 ${esc(order.contact.comment)}`) : '') +
      (order.contact?.giftNote ? p(esc(order.contact.giftNote).replace(/\n/g, '<br>')) : '') +
      button(`${siteUrl()}/admin/collections/orders/${order.id}`, 'Відкрити в адмінці'),
  )
  await send(
    payload,
    to,
    `Нове замовлення №${order.orderNumber} — ${formatUAH(order.amount ?? 0)}`,
    html,
  )
}

/** The certificate to its recipient: the code, the sum, until when, who it is from and the wishes. True when sent. */
export async function giftCardLetter(payload: Payload, card: GiftCard, order: Order) {
  if (!card.recipientEmail) return false
  const s = await shop(payload)
  const from = order.contact?.fullName ? esc(order.contact.fullName) : 'Хтось, хто про вас думає,'
  const until = card.expiresAt
    ? new Date(card.expiresAt).toLocaleDateString('uk-UA', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : ''
  const html = layout(
    s,
    `${card.recipientName ? `${card.recipientName}, вам` : 'Вам'} подарунок — сертифікат на ${formatUAH(card.initial ?? 0)}`,
    p(`${from} дарує вам сертифікат у ${esc(s.name)}.`) +
      (card.message
        ? `<blockquote style="margin:0 0 16px;padding:12px 16px;border-left:4px solid ${GREEN};background:#f8f7f3;font-size:15px;line-height:1.55">${esc(card.message)}</blockquote>`
        : '') +
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px;border:2px dashed ${GREEN};border-radius:12px"><tr><td align="center" style="padding:18px">
<div style="font-size:13px;color:${MUTED}">Код сертифіката</div>
<div style="font-size:26px;font-weight:bold;letter-spacing:2px;margin:6px 0">${esc(card.code)}</div>
<div style="font-size:15px">на <b>${esc(formatUAH(card.initial ?? 0))}</b>${until ? ` · діє до ${esc(until)}` : ''}</div></td></tr></table>` +
      p(
        'Оберіть товари й введіть код у полі «Подарунковий сертифікат» при оформленні. Можна витратити частинами — залишок збережеться.',
        true,
      ) +
      button(`${siteUrl()}/shop`, 'Обрати подарунок'),
  )
  return send(payload, card.recipientEmail, `Вам подарунковий сертифікат ${s.name}`, html)
}

/** «Ми повернули кошти» to the buyer after a refund (lib/checkout/refund.server). */
export async function orderRefunded(
  payload: Payload,
  order: Order,
  r: {
    lines?: unknown
    money?: number | null
    gift?: number | null
    bonus?: number | null
    method?: string | null
    receiptUrl?: string | null
  },
) {
  if (!order.customerEmail) return
  const s = await shop(payload)
  const lines = (Array.isArray(r.lines) ? r.lines : []) as { title: string; quantity: number }[]
  const how: Record<string, string> = {
    card: 'на картку, якою ви платили (зазвичай до 3 банківських днів)',
    transfer: 'переказом на картку',
    cash: 'готівкою',
    other: '',
    none: '',
  }
  const parts = [
    (r.money ?? 0) > 0
      ? `<b>${esc(formatUAH(r.money ?? 0))}</b> ${esc(how[r.method ?? ''] ?? '')}`
      : '',
    (r.gift ?? 0) > 0
      ? `<b>${esc(formatUAH(r.gift ?? 0))}</b> — назад на подарунковий сертифікат ${esc(order.totals?.giftCardCode ?? '')}`
      : '',
    (r.bonus ?? 0) > 0
      ? `<b>${Math.round((r.bonus ?? 0) / 100)} бонусів</b> — назад на ваш бонусний рахунок`
      : '',
  ].filter(Boolean)
  const html = layout(
    s,
    `Ми повернули кошти за замовлення №${order.orderNumber}`,
    (lines.length
      ? p(`Повернення: ${lines.map((l) => `${esc(l.title)} × ${l.quantity}`).join(', ')}.`)
      : '') +
      parts.map((x) => p(x)).join('') +
      (r.receiptUrl ? button(r.receiptUrl, 'Чек повернення') : '') +
      p('Якщо щось не так — просто відповідайте на цей лист.', true),
  )
  await send(
    payload,
    order.customerEmail,
    `Повернення коштів за замовлення №${order.orderNumber} — ${s.name}`,
    html,
  )
}

/** A short letter to a buyer (subscription reminders, lib/subscriptionRemind.server): a title, paragraphs (HTML, already
 * escaped by the caller), an optional button. */
export async function buyerLetter(
  payload: Payload,
  to: string,
  subject: string,
  title: string,
  paragraphs: string[],
  action?: { href: string; label: string },
) {
  const s = await shop(payload)
  return send(
    payload,
    to,
    subject,
    layout(
      s,
      title,
      paragraphs.map((x) => p(x)).join('') + (action ? button(action.href, action.label) : ''),
    ),
  )
}
