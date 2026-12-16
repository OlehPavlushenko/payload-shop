// /gift-card — «Подарунковий сертифікат»: the buyer picks a sum (the settings' offered sums or an own one within the
// limits), who it is for and the wishes, sees the certificate as it will arrive, and pays by card
// (components/giftCard/GiftCardForm → POST /next/gift-card → WayForPay). Switched off in the settings → 404.
// Uses the cached CheckoutSettings global and lib/giftCards.
import type { Metadata } from 'next'

import { staticPageMeta } from '@/lib/seo'
import { notFound } from 'next/navigation'
import React from 'react'

import { GiftCardForm } from '@/components/giftCard/GiftCardForm'
import { GIFT_DEFAULTS, giftAmounts } from '@/lib/giftCards'
import { getCachedGlobal } from '@/utilities/getGlobals'

export default async function GiftCardPage() {
  const s = await getCachedGlobal('checkout-settings', 0)()
  const gc = s.giftCards
  if (gc?.enabled === false) notFound()
  return (
    <div className="sec">
      <div className="container">
        <GiftCardForm
          amounts={giftAmounts(gc?.amounts)}
          max={gc?.max ?? GIFT_DEFAULTS.max}
          min={gc?.min ?? GIFT_DEFAULTS.min}
          months={gc?.months ?? GIFT_DEFAULTS.months}
          shop={process.env.SITE_NAME || 'Магазин'}
        />
      </div>
    </div>
  )
}

export const generateMetadata = (): Promise<Metadata> =>
  staticPageMeta(
    '/gift-card',
    'Подарунковий сертифікат',
    'Електронний сертифікат на будь-яку суму: надішлемо на email одержувача одразу після оплати.',
  )
