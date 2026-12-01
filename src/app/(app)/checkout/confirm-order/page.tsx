// Order confirmation page: shows the confirming state after Stripe redirects back; uses ConfirmOrder.
import type { Metadata } from 'next'

import { mergeOpenGraph } from '@/utilities/mergeOpenGraph'
import React, { Fragment } from 'react'
import { ConfirmOrder } from '@/components/checkout/ConfirmOrder'

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>

export default async function ConfirmOrderPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: SearchParams
}) {
  const searchParams = await searchParamsPromise

  const paymentIntent = searchParams.paymentId

  return (
    <div className="container min-h-[90vh] flex py-12">
      <ConfirmOrder />
    </div>
  )
}

export const metadata: Metadata = {
  description: 'Підтвердження замовлення.',
  openGraph: mergeOpenGraph({
    title: 'Підтвердження замовлення',
    url: '/checkout/confirm-order',
  }),
  title: 'Підтвердження замовлення',
}
