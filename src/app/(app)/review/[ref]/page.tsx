// /review/<order number>.<sig>: «Як вам покупка?» — the page a «Відгук після отримання» message links to (lib/reviewAsk.server
// reviewLink): the order's products to rate, reviews verified by the order. Opens without signing in (the signed
// reference); unknown / forged / not received → 404; app «Відгуки покупців» off → 404. Not indexed.
// Renders components/reviews/OrderReview with lib/reviewAsk.server reviewPagePayload.
import configPromise from '@payload-config'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'

import { OrderReview } from '@/components/reviews/OrderReview'
import { featureOn } from '@/lib/features'
import { reviewPagePayload } from '@/lib/reviewAsk.server'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Як вам покупка?',
  robots: { index: false, follow: false },
}

export default async function ReviewOrderPage({ params }: { params: Promise<{ ref: string }> }) {
  if (!featureOn('reviews')) notFound()
  const ref = decodeURIComponent((await params).ref).slice(0, 40)
  const payload = await getPayload({ config: configPromise })
  const data = await reviewPagePayload(payload, ref)
  if (!data || !data.items.length) notFound()
  return (
    <section className="bg-muted pt-8 pb-12 md:pt-10 lg:pb-16">
      <div className="container max-w-2xl">
        <OrderReview
          items={data.items}
          name={data.name}
          orderNumber={data.orderNumber}
          refKey={ref}
          reward={data.reward}
        />
      </div>
    </section>
  )
}
