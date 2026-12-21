// Can this promo code be used now, by this buyer (lib/discounts/server, docs/DISCOUNTS.md §5.3 texts): liveError —
// active, dates, usage limit; eligible — a personal e-mail, logged-in only, first order only, per-buyer limits
// counted over the buyer's orders (by account, phone or e-mail; cancelled / refunded don't count). Payload Local API.
import type { Payload, Where } from 'payload'

import { KYIV_TZ } from '@/lib/dates'
import type { Discount } from '@/payload-types'

export type Customer = { userId?: number | null; email?: string | null; phone?: string | null }

const dateUk = (iso: string) =>
  new Date(iso).toLocaleDateString('uk-UA', {
    day: 'numeric',
    month: 'long',
    timeZone: KYIV_TZ,
  })

/** «o***@gmail.com»: enough for the buyer to recognise their own address, not the whole of it. */
function maskEmail(email: string): string {
  const [name, domain] = email.trim().split('@')
  return domain ? `${name.slice(0, 1)}***@${domain}` : '***'
}

/** Orders of this buyer that count (not cancelled, not refunded). */
function buyerWhere(c: Customer): Where[] {
  return [
    ...(c.userId ? [{ customer: { equals: c.userId } }] : []),
    ...(c.phone ? [{ 'contact.phone': { equals: c.phone } }] : []),
    ...(c.email ? [{ customerEmail: { equals: c.email.toLowerCase() } }] : []),
  ]
}

/** Can this buyer use the discount? (null = yes, else the text for the buyer). Without strict, unknown contacts pass. */
export async function eligible(
  payload: Payload,
  d: Discount,
  c: Customer,
  strict: boolean,
): Promise<string | null> {
  const code = d.code
  const who = buyerWhere(c)
  if (d.onlyEmail) {
    const mail = (c.email ?? '').trim().toLowerCase()
    if ((strict || mail) && mail !== d.onlyEmail.trim().toLowerCase())
      return `Промокод ${code} виданий для пошти ${maskEmail(d.onlyEmail)} — вкажіть її в контактах.`
  }
  if (d.eligibility === 'loggedIn' && !c.userId)
    return `Код ${code} діє для зареєстрованих покупців — увійдіть у кабінет.`
  if (d.eligibility === 'firstOrder' && who.length) {
    const { totalDocs } = await payload.count({
      collection: 'orders',
      overrideAccess: true,
      where: { and: [{ status: { not_in: ['cancelled', 'refunded'] } }, { or: who }] },
    })
    if (totalDocs > 0) return `Код ${code} діє лише на перше замовлення.`
  }
  const limit = d.oncePerCustomer ? 1 : (d.perCustomerLimit ?? 0)
  if (limit > 0 && who.length && d.trigger !== 'automatic') {
    const { totalDocs } = await payload.count({
      collection: 'orders',
      overrideAccess: true,
      where: {
        and: [
          { 'totals.discountCode': { equals: code } },
          { status: { not_in: ['cancelled', 'refunded'] } },
          { or: who },
        ],
      },
    })
    if (totalDocs >= limit) return `Промокод ${code} уже використано з цим телефоном або email.`
  }
  return null
}

/** Is the discount on now (active, dates, usage)? null = yes, else the text (§5.3). */
export function liveError(d: Discount, now = Date.now()) {
  const code = d.code
  if (!d.active || (d.endsAt && Date.parse(d.endsAt) < now)) return `Промокод ${code} уже не діє.`
  if (d.startsAt && Date.parse(d.startsAt) > now)
    return `Промокод ${code} діятиме з ${dateUk(d.startsAt)}.`
  if (d.usageLimit && (d.timesUsed ?? 0) >= d.usageLimit) return `Промокод ${code} вичерпано.`
  return null
}
