// /subscription/<id>.<sig>: the buyer's subscription page (app «subscriptions»), opened from a reminder (Telegram,
// e-mail, SMS) or «Мої підписки» — the signed key opens it without signing in (lib/subscriptionKit.server subByKey).
// Not indexed. Breadcrumbs back to the cabinet (components/blog/Breadcrumbs). Renders components/subscription/SubscriptionManage with lib/subscriptionView.server subView.
import configPromise from '@payload-config'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'

import { Breadcrumbs } from '@/components/blog/Breadcrumbs'
import { SubscriptionManage } from '@/components/subscription/SubscriptionManage'
import { featureOn } from '@/lib/features'
import { subByKey } from '@/lib/subscriptionKit.server'
import { subView } from '@/lib/subscriptionView.server'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Ваша підписка',
  robots: { index: false, follow: false },
}

export default async function SubscriptionPage({ params }: { params: Promise<{ key: string }> }) {
  if (!featureOn('subscriptions')) notFound()
  const { key } = await params
  const payload = await getPayload({ config: configPromise })
  const sub = await subByKey(payload, decodeURIComponent(key))
  if (!sub) notFound()
  const view = await subView(payload, sub)
  return (
    <section className="bg-muted pt-8 pb-12 md:pt-10 lg:pb-16">
      <div className="container max-w-3xl">
        {/* The way back: the cabinet's subscriptions (a guest from a reminder link lands on the sign-in) */}
        <Breadcrumbs
          className="mb-4"
          items={[
            { label: 'Мій кабінет', href: '/account' },
            { label: 'Підписки', href: '/account/subscriptions' },
            { label: 'Ваша підписка' },
          ]}
        />
        <SubscriptionManage initial={view} />
      </div>
    </section>
  )
}
