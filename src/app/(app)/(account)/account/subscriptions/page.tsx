// /account/subscriptions «Мої підписки» (app «subscriptions»): the buyer's subscriptions (by account or its e-mail,
// lib/subscriptionView.server buyerSubscriptions) — what comes, how often, the next date, the state — each opening its
// page /subscription/<key> to confirm, skip, move, pause or cancel. Not signed in → /login. Payload Local API.
import configPromise from '@payload-config'
import { ChevronRight, Repeat } from 'lucide-react'
import type { Metadata } from 'next'
import { headers as getHeaders } from 'next/headers'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { AccountHeading } from '@/components/account/AccountHeading'
import { EmptyState } from '@/components/account/EmptyState'
import { featureOn } from '@/lib/features'
import { SUB_STATUS, intervalLabel } from '@/lib/subscriptions'
import { buyerSubscriptions } from '@/lib/subscriptionView.server'
import { dayUk, subPath } from '@/lib/subscriptionKit.server'
import { cn } from '@/utilities/cn'

export const metadata: Metadata = { title: 'Мої підписки' }

export default async function MySubscriptions() {
  if (!featureOn('subscriptions')) notFound()
  const payload = await getPayload({ config: configPromise })
  const { user } = await payload.auth({ headers: await getHeaders() })
  if (!user || user.collection !== 'users') redirect('/login?redirect=/account/subscriptions')
  const subs = await buyerSubscriptions(payload, user)

  const heading = (
    <AccountHeading
      text="Що й коли привеземо. Перенести, пропустити чи скасувати доставку."
      title="Мої підписки"
    />
  )
  if (!subs.length)
    return (
      <div className="flex flex-col gap-6">
        {heading}
        <EmptyState
          cta="До каталогу"
          href="/shop"
          icon={Repeat}
          text="Оформіть товар підпискою на його сторінці — і отримуйте його регулярно зі знижкою. Перед кожною доставкою нагадаємо."
          title="Підписок поки немає"
        />
      </div>
    )

  return (
    <div className="flex flex-col gap-6">
      {heading}
      <ul className="flex flex-col gap-3">
        {subs.map((s) => {
          const status = s.status ?? 'active'
          return (
            <li key={s.id}>
              <Link
                className="flex items-center gap-4 rounded-lg border border-border bg-card p-4 transition-colors hover:border-primary sm:p-5"
                href={subPath(s.id)}
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                  <Repeat aria-hidden className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 font-medium text-heading">
                    {(s.lines ?? [])
                      .map((l) => `${l.title}${(l.quantity ?? 1) > 1 ? ` × ${l.quantity}` : ''}`)
                      .join(', ')}
                  </span>
                  <span className="mt-0.5 block text-sm text-muted-foreground">
                    {intervalLabel(s.days ?? 30)}
                    {status === 'active' && ` · наступна ${dayUk(s.nextDate)}`}
                    {status === 'paused' && ` · пауза до ${dayUk(s.pausedUntil)}`}
                  </span>
                </span>
                <span
                  className={cn(
                    'hidden shrink-0 rounded-full px-3 py-1 text-xs font-semibold sm:inline',
                    status === 'active'
                      ? 'bg-primary/10 text-primary'
                      : status === 'cancelled'
                        ? 'bg-destructive/10 text-destructive'
                        : 'bg-secondary text-muted-foreground',
                  )}
                >
                  {SUB_STATUS[status].label}
                </span>
                <ChevronRight aria-hidden className="size-5 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
