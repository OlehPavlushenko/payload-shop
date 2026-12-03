// GET /next/checkout/telegram?order=<number>&t=<token>[&check=1] → { linked, url, receiptUrl, paid }: the buyer's
// Telegram subscription for the thank-you page (lib/buyerTelegram.server). check=1 first reads the bot's waiting
// «Start» messages (at most once per 2 s, linkBuyersThrottled), so the page sees «підписано» seconds after the buyer presses Start; receiptUrl lets the page
// show the fiscal receipt once Checkbox has made it. The order's secret token opens it. Payload Local API.
import configPromise from '@payload-config'
import { getPayload } from 'payload'

import { buyerTelegramLink, linkBuyersThrottled } from '@/lib/buyerTelegram.server'
import { orderByToken } from '@/lib/checkout/placeOrder.server'

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams
  const payload = await getPayload({ config: configPromise })
  let order = await orderByToken(payload, q.get('order'), q.get('t'))
  if (!order) return Response.json({ ok: false }, { status: 404 })
  if (q.get('check') && !order.contact?.telegramChat) {
    await linkBuyersThrottled(payload)
    order = (await orderByToken(payload, q.get('order'), q.get('t'))) ?? order
  }
  return Response.json(
    {
      ok: true,
      linked: !!order.contact?.telegramChat,
      url: await buyerTelegramLink(order),
      receiptUrl: order.payment?.receiptUrl || null,
      paid: order.paymentStatus === 'paid',
    },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
