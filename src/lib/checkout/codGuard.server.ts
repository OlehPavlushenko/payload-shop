// Cash on delivery guardrails on the server: the buyer's history by phone (orders received = status completed;
// refused = cancelled with the reason «Не забрав посилку») and the verdict of lib/checkout/codGuard for an order sum.
// Used by placeOrder (enforced there, never trusted from the browser) and GET /next/checkout/cod (the checkout's
// payment step). Payload Local API (orders.contact.phone is indexed); phones in formatPhone's form.
import type { Payload } from 'payload'

import type { CheckoutSetting } from '@/payload-types'

import { cardReady } from './wayforpay.server'
import { codVerdict, type CodGuardSettings, type CodHistory, type CodVerdict } from './codGuard'
import { formatPhone } from '@/lib/phone'

export async function codHistory(payload: Payload, phone: string): Promise<CodHistory> {
  const p = formatPhone(phone)
  if (p.length < 17) return { received: 0, refused: 0 }
  const count = (status: 'completed' | 'cancelled', refused = false) =>
    payload
      .count({
        collection: 'orders',
        overrideAccess: true,
        where: {
          and: [
            { 'contact.phone': { equals: p } },
            { status: { equals: status } },
            ...(refused ? [{ cancelReason: { equals: 'refused' } }] : []),
          ],
        },
      })
      .then((r) => r.totalDocs)
  const [received, refused] = await Promise.all([count('completed'), count('cancelled', true)])
  return { received, refused }
}

/** The rules as set; no card prepayment while the shop can't take cards (no WayForPay keys, cardReady). */
export const codSettingsOf = (
  s: Pick<CheckoutSetting, 'codGuard'> | null | undefined,
): CodGuardSettings => {
  const g = (s?.codGuard ?? {}) as CodGuardSettings
  return cardReady() ? g : { ...g, prepay: null }
}

/** The verdict for this phone and sum (kopecks). */
export async function codCheck(
  payload: Payload,
  settings: Pick<CheckoutSetting, 'codGuard'> | null | undefined,
  phone: string,
  total: number,
): Promise<CodVerdict> {
  return codVerdict(codSettingsOf(settings), total, await codHistory(payload, phone))
}
