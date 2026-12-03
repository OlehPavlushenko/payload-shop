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

export default async function Orders() {
  const { user, orders } = await accountOrders()
  if (!user) redirect(`/login?redirect=/orders&warning=${encodeURIComponent('Увійдіть, щоб переглянути замовлення.')}`)

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="font-heading text-2xl font-bold text-heading">Мої замовлення</h2>
        {orders.length > 0 && <span className="text-sm text-muted-foreground">{orders.length} всього</span>}
      </div>
      {orders.length ? (
        orders.map((o) => <OrderCard key={o.id} order={o} />)
      ) : (
        <EmptyState
          cta="До каталогу"
          href="/shop"
          icon={Package}
          text="Тут будуть усі ваші покупки: статус, номер ТТН і можливість повторити замовлення в один клік."
          title="Замовлень ще немає"
        />
      )}
    </section>
  )
}

export const metadata: Metadata = { title: 'Мої замовлення', robots: { index: false } }
