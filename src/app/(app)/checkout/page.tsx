// /checkout: the one-page checkout (components/checkout/CheckoutPage) with the shop's settings from the
// CheckoutSettings global (notice, offer link, quick cities, carriers and payment types on offer) and whether the app
// «Незавершені» is on (draft autosave, «Передзвоніть мені»). Not indexed.
import type { Metadata } from 'next'
import React from 'react'

import { CheckoutPage } from '@/components/checkout/CheckoutPage'
import type { Carrier, PaymentType } from '@/lib/checkout/options'
import { offeredPayments } from '@/lib/checkout/wayforpay.server'
import { featureOn } from '@/lib/features'
import { getCachedGlobal } from '@/utilities/getGlobals'

export default async function Checkout() {
  const s = await getCachedGlobal('checkout-settings', 0)()
  return (
    <CheckoutPage
      settings={{
        notice: s.notice,
        termsLink: s.termsLink,
        quickCities: (s.quickCities ?? '')
          .split(',')
          .map((c) => c.trim())
          .filter(Boolean),
        carriers: (s.carriers?.length ? s.carriers : ['np']) as Carrier[],
        payments: offeredPayments((s.payments?.length ? s.payments : ['cod']) as PaymentType[]),
        recovery: featureOn('recovery'),
      }}
    />
  )
}

export const metadata: Metadata = {
  title: 'Оформлення замовлення',
  description:
    'Оформлення замовлення: доставка Новою Поштою, Укрпоштою, Meest, оплата карткою або при отриманні.',
  robots: { index: false },
}
