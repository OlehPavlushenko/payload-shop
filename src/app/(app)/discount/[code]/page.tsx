// /discount/<CODE>?redirect=/path — Shopify-style promo links for newsletters and social posts: remembers the
// code for the cart (src/lib/discount) and goes on to ?redirect (an internal path) or the shop.
// The code is checked when the cart shows it. Uses ApplyDiscount (client).
import type { Metadata } from 'next'
import React from 'react'

import { ApplyDiscount } from './ApplyDiscount'

export const metadata: Metadata = { robots: { index: false } }

type Args = {
  params: Promise<{ code: string }>
  searchParams: Promise<{ redirect?: string | string[] }>
}

export default async function DiscountLinkPage({ params, searchParams }: Args) {
  const { code } = await params
  const { redirect } = await searchParams
  const target = typeof redirect === 'string' && redirect.startsWith('/') && !redirect.startsWith('//') ? redirect : '/shop'
  return <ApplyDiscount code={decodeURIComponent(code)} redirectTo={target} />
}
