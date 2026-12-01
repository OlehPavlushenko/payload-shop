// Checkout page: wraps CheckoutPage and warns when the Stripe key is missing; uses Next metadata.
import type { Metadata } from 'next'

import { mergeOpenGraph } from '@/utilities/mergeOpenGraph'
import React, { Fragment } from 'react'

import { CheckoutPage } from '@/components/checkout/CheckoutPage'

export default function Checkout() {
  return (
    <div className="container min-h-[90vh] flex">
      {!process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY && (
        <div>
          <Fragment>
            {'Щоб увімкнути оформлення замовлення, '}
            <a
              href="https://dashboard.stripe.com/test/apikeys"
              rel="noopener noreferrer"
              target="_blank"
            >
              отримайте ключі Stripe API
            </a>
            {' і додайте їх у змінні середовища. Подробиці — у '}
            <a
              href="https://github.com/payloadcms/payload/blob/3.x/templates/ecommerce/README.md#stripe"
              rel="noopener noreferrer"
              target="_blank"
            >
              README
            </a>
            {'.'}
          </Fragment>
        </div>
      )}

      <h1 className="sr-only">Оформлення замовлення</h1>

      <CheckoutPage />
    </div>
  )
}

export const metadata: Metadata = {
  description: 'Оформлення замовлення.',
  openGraph: mergeOpenGraph({
    title: 'Оформлення замовлення',
    url: '/checkout',
  }),
  title: 'Оформлення замовлення',
}
