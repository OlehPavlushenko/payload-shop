// /account «Особисті дані»: the last three orders (OrderRow, «Усі замовлення») and the profile form (name, email,
// password: AccountForm) on white cards. Guest orders with the same email are attached (lib/account.server).
// Not signed in → /login.
import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import React from 'react'

import { AccountForm } from '@/components/forms/AccountForm'
import { OrderRow } from '@/components/order/OrderRow'
import { accountOrders } from '@/lib/account.server'

export default async function AccountPage() {
  const { user, orders } = await accountOrders(3)
  if (!user) redirect(`/login?redirect=/account&warning=${encodeURIComponent('Увійдіть, щоб відкрити особистий кабінет.')}`)

  return (
    <>
      {orders.length > 0 && (
        <section className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-xl font-bold text-heading">Останні замовлення</h2>
            <Link className="text-sm text-primary underline underline-offset-2" href="/orders">
              Усі замовлення
            </Link>
          </div>
          {orders.map((o) => (
            <OrderRow key={o.id} order={o} />
          ))}
        </section>
      )}
      <section className="rounded-[var(--radius)] bg-card p-5 shadow-sm md:p-8">
        <h2 className="mb-6 text-xl font-bold text-heading">Особисті дані</h2>
        <AccountForm />
      </section>
    </>
  )
}

export const metadata: Metadata = { title: 'Мій кабінет', robots: { index: false } }
