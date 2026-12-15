// Gift certificates on the server: find a certificate that works now (active, not expired, money left), take a sum
// off it for an order (the use is logged), give sums back when that order is cancelled, and issue certificates for a
// paid purchase (the order's gift group: one certificate for its sum) with the recipient's letter
// (lib/emails.server giftCardLetter). Every balance write goes through one queue (onGiftCards: read → write without
// another write in between), so a checkout and a refund at the same moment can't lose a sum. Uses the Payload Local
// API and lib/giftCards.
import type { Payload } from 'payload'

import type { GiftCard, Order } from '@/payload-types'
import { GIFT_DEFAULTS, newGiftCode, normalizeGiftCode } from './giftCards'

/** The certificate for a code if it can pay now, else a reason. */
export async function usableGiftCard(
  payload: Payload,
  input: string,
): Promise<{ ok: true; card: GiftCard } | { ok: false; message: string }> {
  const code = normalizeGiftCode(input)
  if (!code) return { ok: false, message: 'Код сертифіката має вигляд GIFT-XXXX-XXXX.' }
  const { docs } = await payload.find({
    collection: 'gift-cards',
    where: { code: { equals: code } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const card = docs[0]
  if (!card) return { ok: false, message: 'Такого сертифіката немає. Перевірте код.' }
  if (card.status === 'blocked')
    return { ok: false, message: 'Цей сертифікат заблоковано. Напишіть нам.' }
  if (card.expiresAt && Date.parse(card.expiresAt) < Date.now())
    return { ok: false, message: 'Термін дії сертифіката минув.' }
  if ((card.balance ?? 0) <= 0)
    return { ok: false, message: 'На сертифікаті не залишилось коштів.' }
  return { ok: true, card }
}

// One balance change at a time in this process (its own queue: spendGiftCard runs inside the stock queue)
let queue: Promise<unknown> = Promise.resolve()
function onGiftCards<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn)
  queue = run.catch(() => {})
  return run
}

/** Takes `amount` off the certificate for an order (re-read first: never more than is left). Returns what was taken. */
export const spendGiftCard = (
  payload: Payload,
  cardId: number,
  orderNumber: number,
  amount: number,
) => onGiftCards(() => spendNow(payload, cardId, orderNumber, amount))

async function spendNow(payload: Payload, cardId: number, orderNumber: number, amount: number) {
  const card = await payload.findByID({
    collection: 'gift-cards',
    id: cardId,
    depth: 0,
    overrideAccess: true,
  })
  const take = Math.max(0, Math.min(amount, card.balance ?? 0))
  if (!take) return 0
  await payload.update({
    collection: 'gift-cards',
    id: cardId,
    overrideAccess: true,
    data: {
      balance: (card.balance ?? 0) - take,
      uses: [
        ...(card.uses ?? []),
        { orderNumber, amount: take, at: new Date().toISOString(), returned: false },
      ],
    },
  })
  return take
}

/** A cancelled order's certificate money goes back (each use once). */
export const returnGiftCard = (payload: Payload, order: Pick<Order, 'orderNumber' | 'totals'>) =>
  onGiftCards(() => returnNow(payload, order))

async function returnNow(payload: Payload, order: Pick<Order, 'orderNumber' | 'totals'>) {
  const code = order.totals?.giftCardCode
  if (!code || !order.orderNumber) return
  const { docs } = await payload.find({
    collection: 'gift-cards',
    where: { code: { equals: code } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const card = docs[0]
  if (!card) return
  let back = 0
  const uses = (card.uses ?? []).map((u) => {
    if (u.orderNumber !== order.orderNumber || u.returned) return u
    back += u.amount ?? 0
    return { ...u, returned: true }
  })
  if (!back) return
  await payload.update({
    collection: 'gift-cards',
    id: card.id,
    overrideAccess: true,
    data: { balance: (card.balance ?? 0) + back, uses },
  })
}

/** A refund: `amount` of the order's certificate money goes back (its uses shrink, so a later cancellation returns
 * only the rest); never more than the order took from it. */
export const refundGiftCard = (
  payload: Payload,
  order: Pick<Order, 'orderNumber' | 'totals'>,
  amount: number,
) =>
  onGiftCards(async () => {
    const code = order.totals?.giftCardCode
    if (!amount || !code) return
    const { docs } = await payload.find({
      collection: 'gift-cards',
      where: { code: { equals: code } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
    const card = docs[0]
    if (!card) return
    let rest = amount
    const uses = (card.uses ?? []).map((u) => {
      if (u.orderNumber !== order.orderNumber || u.returned || !rest) return u
      const take = Math.min(rest, u.amount ?? 0)
      rest -= take
      const left = (u.amount ?? 0) - take
      return { ...u, amount: left, returned: left === 0 }
    })
    const back = amount - rest
    if (!back) return
    await payload.update({
      collection: 'gift-cards',
      id: card.id,
      overrideAccess: true,
      data: { balance: (card.balance ?? 0) + back, uses },
    })
  })

/** A paid certificate purchase: the certificate (once), its letter, its code kept on the order. */
export async function issueGiftCards(payload: Payload, order: Order) {
  const g = order.gift
  if (!g?.recipientEmail || g.codes) return
  const settings = await payload.findGlobal({
    slug: 'checkout-settings',
    depth: 0,
    overrideAccess: true,
  })
  const months = settings.giftCards?.months || GIFT_DEFAULTS.months
  const expires = new Date()
  expires.setMonth(expires.getMonth() + months)
  let card: GiftCard | null = null
  for (let attempt = 0; attempt < 5 && !card; attempt++) {
    try {
      card = await payload.create({
        collection: 'gift-cards',
        overrideAccess: true,
        data: {
          code: newGiftCode(),
          status: 'active',
          initial: order.amount ?? 0,
          balance: order.amount ?? 0,
          expiresAt: expires.toISOString(),
          recipientName: g.recipientName,
          recipientEmail: g.recipientEmail,
          message: g.message,
          buyerOrder: order.orderNumber,
        },
      })
    } catch (e) {
      if (!/unique|code/i.test(String((e as Error).message))) throw e
    }
  }
  if (!card) return
  await payload.update({
    collection: 'orders',
    id: order.id,
    overrideAccess: true,
    context: { moneySkip: true, buyerTelegramSkip: true },
    // The certificate is delivered by e-mail: the purchase is done («Отримане»)
    data: { gift: { ...g, codes: card.code }, status: 'completed' },
  })
  const { giftCardLetter } = await import('./emails.server')
  const sent = await giftCardLetter(payload, card, order).catch((e) => {
    payload.logger.error(`gift card letter ${card!.code}: ${(e as Error).message}`)
    return false
  })
  if (sent)
    await payload.update({
      collection: 'gift-cards',
      id: card.id,
      overrideAccess: true,
      data: { sentAt: new Date().toISOString() },
    })
}
