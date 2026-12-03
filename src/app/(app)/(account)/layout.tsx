// The buyer's cabinet frame (/orders, /orders/<id>, /account, /account/addresses) for a signed-in buyer: a soft band
// with the breadcrumbs, the buyer's initials, «Вітаємо, <ім’я>!» and the e-mail; below, the cabinet menu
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
    <div className="min-h-[70vh] bg-muted pb-16">
      <div className="border-b border-border bg-secondary">
        <div className="container flex flex-col gap-5 pt-6 pb-7 lg:pt-8 lg:pb-9">
          <Breadcrumbs items={[{ label: 'Мій кабінет' }]} />
          <div className="flex items-center gap-4">
            <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-full bg-primary font-heading text-lg font-bold text-primary-foreground">
              {initials(user.name, user.email)}
            </span>
            <div className="min-w-0">
              <h1 className="font-heading text-[clamp(1.6rem,1.2vw+1.2rem,2.2rem)] leading-tight font-bold text-heading">
                Вітаємо{first ? `, ${first}` : ''}!
              </h1>
              <p className="truncate text-sm text-muted-foreground">{user.email}</p>
            </div>
          </div>
        </div>
      </div>
      <div className="container grid grid-cols-[minmax(0,1fr)] gap-6 pt-6 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-10 lg:pt-10">
        <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <AccountSidebar orders={orders} />
        </aside>
        <div className="flex min-w-0 flex-col gap-6">
          <RenderParams />
          {children}
        </div>
      </div>
    </div>
  )
}
