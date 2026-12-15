// The buyer's cabinet frame (/account overview, /orders, /orders/<id>, /account/wishlist, /account/addresses,
// /account/profile) for a signed-in buyer: a light header row with the breadcrumbs, the buyer's initials,
// «Вітаємо, <ім’я>!» and the e-mail; below, the cabinet menu
// (AccountSidebar: a left column from 1024 px; on phones the overview is the menu list and the other pages start with
// the switcher card «Мій кабінет · <розділ> ⌄» + their AccountHeading, the greeting shown only on the overview: AccountHello) and the page. A guest
// opening an order by its link sees the page alone. Shows ?warning= / ?success= messages (RenderParams). Uses
// Payload auth and lib/account.server for the orders count.
import configPromise from '@payload-config'
import { headers as getHeaders } from 'next/headers.js'
import { getPayload } from 'payload'
import type { ReactNode } from 'react'

import { AccountHello } from '@/components/account/AccountHello'
import { AccountSidebar } from '@/components/account/AccountSidebar'
import { Breadcrumbs } from '@/blocks/shared/Breadcrumbs'
import { RenderParams } from '@/components/RenderParams'
import { featureOn } from '@/lib/features'

const initials = (name?: string | null, email?: string | null) =>
  (
    (name ?? '')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join('') || (email ?? '?')[0]
  ).toUpperCase()

export default async function AccountLayout({ children }: { children: ReactNode }) {
  const payload = await getPayload({ config: configPromise })
  const { user } = await payload.auth({ headers: await getHeaders() })
  const orders = user
    ? (
        await payload.count({
          collection: 'orders',
          where: { customer: { equals: user.id } },
          overrideAccess: true,
        })
      ).totalDocs
    : 0
  const first = user?.name?.trim().split(/\s+/)[0]

  if (!user) {
    return (
      <div className="min-h-[60vh] bg-muted pt-8 pb-16">
        <div className="container flex flex-col gap-6">
          <RenderParams />
          {children}
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-[70vh] pb-16">
      {/* A light header row on the page itself (no heavy band): crumbs, initials, greeting, e-mail */}
      <AccountHello
        crumbs={<Breadcrumbs items={[{ label: 'Мій кабінет' }]} />}
        email={user.email}
        greeting={`Вітаємо${first ? `, ${first}` : ''}!`}
        initials={initials(user.name, user.email)}
      />
      <div className="container grid grid-cols-[minmax(0,1fr)] gap-6 pt-6 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-10 lg:pt-8">
        <AccountSidebar orders={orders} subscriptions={featureOn('subscriptions')} />
        <div className="flex min-w-0 flex-col gap-6">
          <RenderParams className="empty:hidden" />
          {children}
        </div>
      </div>
    </div>
  )
}
