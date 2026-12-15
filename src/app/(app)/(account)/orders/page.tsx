// /orders «Мої замовлення»: the signed-in buyer's orders, newest first (guest orders with the same email attached:
// lib/account.server), each an OrderCard (stage, photos, sum, track the parcel, repeat the order); none yet → an
// empty state with the way to the catalogue. Not signed in → /login.
import { Package } from 'lucide-react'
import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import React from 'react'

import { EmptyState } from '@/components/account/EmptyState'
import { OrderCard } from '@/components/order/OrderCard'
import { accountOrders } from '@/lib/account.server'
import { AccountHeading } from '@/components/account/AccountHeading'

export default async function Orders() {
  const { user, orders } = await accountOrders()
  if (!user)
    redirect(
      `/login?redirect=/orders&warning=${encodeURIComponent('Увійдіть, щоб переглянути замовлення.')}`,
    )

  return (
    <section className="flex flex-col gap-6">
      <AccountHeading
        aside={
          orders.length > 0 ? (
            <span className="text-sm text-muted-foreground">{orders.length} всього</span>
          ) : undefined
        }
        text="Статус, номер ТТН і повтор замовлення в один клік."
        title="Мої замовлення"
      />
      {orders.length ? (
        <div className="flex flex-col gap-4">
          {orders.map((o) => (
            <OrderCard key={o.id} order={o} />
          ))}
        </div>
      ) : (
        <EmptyState
          cta="До каталогу"
          href="/shop"
          icon={Package}
          text="Оберіть щось у каталозі — замовлення з’явиться тут."
          title="Замовлень ще немає"
        />
      )}
    </section>
  )
}

export const metadata: Metadata = { title: 'Мої замовлення', robots: { index: false } }
