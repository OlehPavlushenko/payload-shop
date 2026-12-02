// /orders: the signed-in buyer's orders, newest first (guest orders with the same email attached:
// lib/account.server), each an OrderRow card; none yet → a way to the catalogue. Not signed in → /login.
import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import React from 'react'

import { OrderRow } from '@/components/order/OrderRow'
import { Button } from '@/components/ui/button'
import { accountOrders } from '@/lib/account.server'

export default async function Orders() {
  const { user, orders } = await accountOrders()
  if (!user) redirect(`/login?redirect=/orders&warning=${encodeURIComponent('Увійдіть, щоб переглянути замовлення.')}`)

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-xl font-bold text-heading">Мої замовлення</h2>
      {orders.length ? (
        orders.map((o) => <OrderRow key={o.id} order={o} />)
      ) : (
        <div className="flex flex-col items-center gap-4 rounded-[var(--radius)] bg-card px-6 py-12 text-center">
          <p className="text-heading">У вас ще немає замовлень.</p>
          <Button asChild>
            <Link href="/shop">До каталогу</Link>
          </Button>
        </div>
      )}
    </section>
  )
}

export const metadata: Metadata = { title: 'Мої замовлення', robots: { index: false } }
