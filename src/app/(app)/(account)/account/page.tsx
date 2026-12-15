// /account «Огляд» — where the cabinet opens: tiles for orders, saved products, bonuses, addresses and the profile
// (components/account/OverviewTiles), then the last order as a card with «Усі замовлення», or, with no orders yet,
// one clear first step to the catalogue. Guest orders with the same e-mail are attached (lib/account.server).
// Not signed in → /login.
import configPromise from '@payload-config'
import { Package } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { EmptyState } from '@/components/account/EmptyState'
import { OverviewTiles } from '@/components/account/OverviewTiles'
import { OrderCard } from '@/components/order/OrderCard'
import { accountOrders } from '@/lib/account.server'
import { bonusSettingsOf } from '@/lib/bonuses'
import { bonusBalance } from '@/lib/bonuses.server'

export default async function AccountOverviewPage() {
  const { user, orders } = await accountOrders(1)
  if (!user)
    redirect(
      `/login?redirect=/account&warning=${encodeURIComponent('Увійдіть, щоб відкрити особистий кабінет.')}`,
    )
  const payload = await getPayload({ config: configPromise })
  const [{ totalDocs: orderCount }, { totalDocs: addresses }, settings] = await Promise.all([
    payload.count({
      collection: 'orders',
      where: { customer: { equals: user.id } },
      overrideAccess: true,
    }),
    payload.count({
      collection: 'addresses',
      where: { customer: { equals: user.id } },
      overrideAccess: true,
    }),
    payload.findGlobal({ slug: 'checkout-settings', depth: 0, overrideAccess: true }),
  ])
  const bonuses = bonusSettingsOf(settings.bonuses).enabled
    ? await bonusBalance(payload, user.id)
    : null

  return (
    <>
      <OverviewTiles
        addresses={addresses}
        bonuses={bonuses}
        email={user.email}
        orders={orderCount}
      />
      {orders[0] ? (
        <section className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-heading text-xl font-bold text-heading">Останнє замовлення</h2>
            <Link
              className="text-sm font-medium text-primary underline-offset-4 hover:underline"
              href="/orders"
            >
              Усі замовлення
            </Link>
          </div>
          <OrderCard order={orders[0]} />
        </section>
      ) : (
        <EmptyState
          cta="До каталогу"
          href="/shop"
          icon={Package}
          text="Оберіть щось у каталозі — тут зʼявиться статус замовлення, номер ТТН і кнопка «Повторити»."
          title="Перше замовлення попереду"
        />
      )}
    </>
  )
}

export const metadata: Metadata = { title: 'Мій кабінет', robots: { index: false } }
