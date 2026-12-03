// /account «Профіль»: the last order as a card (if any, with «Усі замовлення»), then the profile (name, e-mail) and
// the password as two cards (forms/AccountForm). Guest orders with the same email are attached (lib/account.server).
// Not signed in → /login.
import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import React from 'react'

import { PasswordForm, ProfileForm } from '@/components/forms/AccountForm'
import { OrderCard } from '@/components/order/OrderCard'
import { accountOrders } from '@/lib/account.server'

export default async function AccountPage() {
  const { user, orders } = await accountOrders(1)
  if (!user) redirect(`/login?redirect=/account&warning=${encodeURIComponent('Увійдіть, щоб відкрити особистий кабінет.')}`)

  return (
    <>
      <h2 className="font-heading text-2xl font-bold text-heading">Профіль</h2>
      {orders[0] && (
        <section className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-4">
            <h3 className="text-sm font-semibold tracking-[0.06em] text-muted-foreground uppercase">Останнє замовлення</h3>
            <Link className="text-sm font-medium text-primary underline-offset-4 hover:underline" href="/orders">
              Усі замовлення
            </Link>
          </div>
          <OrderCard order={orders[0]} />
        </section>
      )}
      <ProfileForm />
      <PasswordForm />
    </>
  )
}

export const metadata: Metadata = { title: 'Профіль', robots: { index: false } }
