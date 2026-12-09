// The buyer's cabinet frame (/account overview, /orders, /orders/<id>, /account/wishlist, /account/addresses,
// /account/profile) for a signed-in buyer: a light header row with the breadcrumbs, the buyer's initials,
// «Вітаємо, <ім’я>!» and the e-mail; below, the cabinet menu
// (AccountSidebar: a left column from 1024 px, a row of pills on phones) and the page on the right. A guest
// opening an order by its link sees the page alone. Shows ?warning= / ?success= messages (RenderParams). Uses
// Payload auth and lib/account.server for the orders count.
import configPromise from '@payload-config'
import { headers as getHeaders } from 'next/headers.js'
import { getPayload } from 'payload'
import type { ReactNode } from 'react'

import { AccountSidebar } from '@/components/account/AccountSidebar'
import { Breadcrumbs } from '@/blocks/shared/Breadcrumbs'
import { RenderParams } from '@/components/RenderParams'
import { featureOn } from '@/lib/features'

const initials = (name?: string | null, email?: string | null) =>
  ((name ?? '').trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('') || (email ?? '?')[0]).toUpperCase()

export default async function AccountLayout({ children }: { children: ReactNode }) {
  const payload = await getPayload({ config: configPromise })
  const { user } = await payload.auth({ headers: await getHeaders() })
  const orders = user ? (await payload.count({ collection: 'orders', where: { customer: { equals: user.id } }, overrideAccess: true })).totalDocs : 0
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
      <div className="container flex flex-col gap-4 pt-6 lg:pt-8">
        <Breadcrumbs items={[{ label: 'Мій кабінет' }]} />
        <div className="flex items-center gap-3 border-b pb-6">
          <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-primary/10 font-heading text-base font-bold text-primary">
            {initials(user.name, user.email)}
          </span>
          <div className="min-w-0">
            <h1 className="font-heading text-2xl leading-tight font-bold text-heading">Вітаємо{first ? `, ${first}` : ''}!</h1>
            <p className="truncate text-sm text-muted-foreground">{user.email}</p>
          </div>
        </div>
      </div>
      <div className="container grid grid-cols-[minmax(0,1fr)] gap-6 pt-6 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-10 lg:pt-8">
        <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <AccountSidebar orders={orders} subscriptions={featureOn('subscriptions')} />
        </aside>
        <div className="flex min-w-0 flex-col gap-6">
          <RenderParams />
          {children}
        </div>
      </div>
    </div>
  )
}
