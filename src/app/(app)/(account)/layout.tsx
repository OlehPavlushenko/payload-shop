// The buyer's account frame (/account, /orders, /orders/<id>): a soft band with «Мій кабінет», a greeting and the
// tabs (AccountNav: Замовлення, Особисті дані, Обране, Вийти) for a signed-in buyer, then the page on the soft
// background. A guest opening an order by its link sees no tabs. Uses Payload auth and RenderParams (?warning=…).
import configPromise from '@payload-config'
import { headers as getHeaders } from 'next/headers.js'
import { getPayload } from 'payload'
import type { ReactNode } from 'react'

import { AccountNav } from '@/components/AccountNav'
import { RenderParams } from '@/components/RenderParams'

export default async function AccountLayout({ children }: { children: ReactNode }) {
  const payload = await getPayload({ config: configPromise })
  const { user } = await payload.auth({ headers: await getHeaders() })

  return (
    <div className="min-h-[70vh] bg-muted pb-16">
      {user && (
        <div className="border-b border-border bg-secondary">
          <div className="container flex flex-wrap items-end justify-between gap-x-8 gap-y-4 pt-10 pb-0">
            <div className="pb-5">
              <h1 className="font-heading text-[clamp(1.9rem,1.4vw+1.3rem,2.6rem)] font-bold text-heading">Мій кабінет</h1>
              <p className="text-sm text-muted-foreground">Вітаємо{user.name ? `, ${user.name}` : ''}! {user.email}</p>
            </div>
            <AccountNav />
          </div>
        </div>
      )}
      <div className="container pt-8">
        <RenderParams className="mb-6" />
        <div className="flex flex-col gap-6">{children}</div>
      </div>
    </div>
  )
}
