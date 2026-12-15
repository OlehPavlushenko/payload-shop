// When buyers get an SMS about their order (lib/sms.server sends): «прийнято» when the order is placed (a card order
// when it is paid) — called beside the «прийнято» e-mail (next/checkout, settle.server, the manual order); «відправлено»
// with the ТТН (and the sum to pay on delivery) and «скасовано» from the orders afterChange hook. «Лише тим, хто не
// підключив Telegram» skips buyers who get the same news from the bot. Settings: CheckoutSettings.sms. Server only.
import type { CollectionAfterChangeHook, Payload } from 'payload'

import type { Order } from '@/payload-types'

import { formatUAH } from './currency'
import {
  sendSms,
  SMS_DEFAULTS,
  smsSettings,
  smsText,
  type SmsEvent,
  type SmsSettings,
} from './sms.server'
import { cashDue } from '@/lib/checkout/stageRules'

const site = () =>
  (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000').replace(/\/$/, '')

const wants = (
  s: SmsSettings,
  event: Exclude<SmsEvent, 'test' | 'subscription' | 'reorder' | 'review'>,
  o: Order,
) =>
  !!s.enabled && !!s[event] && !(s.onlyNoTelegram && event !== 'placed' && o.contact?.telegramChat)

async function send(
  payload: Payload,
  o: Order,
  event: Exclude<SmsEvent, 'test' | 'subscription' | 'reorder' | 'review'>,
) {
  const s = await smsSettings(payload)
  if (!wants(s, event, o)) return
  const template = s[`${event}Text`]?.trim() || SMS_DEFAULTS[event]
  let text = smsText(template, o, site())
  if (event === 'shipped' && cashDue(o) > 0 && !template.includes('{sum}')) {
    text += ` При отриманні: ${formatUAH(cashDue(o))}.`
  }
  // Viber (when on): the order page is a button, the text keeps the rest
  const link = `${site()}/checkout/thank-you?order=${o.orderNumber}&t=${o.accessToken}`
  const button = text.includes(link) ? { caption: 'Статус замовлення', url: link } : null
  const viberText = button
    ? text
        .replace(link, '')
        .replace(/[\s.,:;—-]*(Статус|Деталі)?:?\s*$/i, '.')
        .replace(/\.\.$/, '.')
        .trim()
    : null
  await sendSms(
    payload,
    { phone: o.contact?.phone, text, event, orderNumber: o.orderNumber, button, viberText },
    s,
  )
}

/** «Замовлення прийнято» — called where the «прийнято» e-mail goes. Never throws. */
export function smsOrderPlaced(payload: Payload, order: Order) {
  void send(payload, order, 'placed').catch((e) =>
    payload.logger.warn(`[sms] №${order.orderNumber}: ${(e as Error).message}`),
  )
}

/** Orders afterChange: shipped (a new ТТН) and cancelled. */
export const orderSmsHook: CollectionAfterChangeHook<Order> = ({
  doc,
  previousDoc,
  operation,
  req,
}) => {
  if (operation !== 'update' || !previousDoc) return doc
  const event: 'shipped' | 'cancelled' | null =
    doc.status === 'cancelled' && previousDoc.status !== 'cancelled'
      ? 'cancelled'
      : doc.delivery?.waybill && doc.delivery.waybill !== previousDoc.delivery?.waybill
        ? 'shipped'
        : null
  // A card order that was never paid got no «прийнято», so no «скасовано» either (as the e-mail: emails.server)
  if (event === 'cancelled' && doc.payment?.type === 'card' && doc.paymentStatus !== 'paid')
    return doc
  if (event)
    void send(req.payload, doc, event).catch((e) =>
      req.payload.logger.warn(`[sms] №${doc.orderNumber}: ${(e as Error).message}`),
    )
  return doc
}
