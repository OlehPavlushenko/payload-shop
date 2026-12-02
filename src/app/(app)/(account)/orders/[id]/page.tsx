// /orders/<id>: one order for its buyer — the signed-in owner, or a guest with the order's secret token
// (?accessToken=…, from the order link / find-order). The stage as a step line (Нове → Підтверджене → Відправлене
// → Отримане, or «Скасоване»), then OrderDetails (lines, totals, delivery with the ТТН, payment). Anyone else → 404.
// Uses the Payload Local API and lib/checkout/options.
import configPromise from '@payload-config'
import { Check, ChevronLeft } from 'lucide-react'
import type { Metadata } from 'next'
import { headers as getHeaders } from 'next/headers.js'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { OrderDetails } from '@/components/order/OrderDetails'
import { ORDER_STAGES } from '@/lib/checkout/options'
import { cn } from '@/utilities/cn'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ accessToken?: string }> }

export default async function OrderPage({ params, searchParams }: Props) {
  const { id } = await params
  const { accessToken = '' } = await searchParams
  const payload = await getPayload({ config: configPromise })
  const { user } = await payload.auth({ headers: await getHeaders() })

  const order = await payload.findByID({ collection: 'orders', id: Number(id), depth: 0, overrideAccess: true }).catch(() => null)
  const owner = order && user && (typeof order.customer === 'object' ? order.customer?.id : order.customer) === user.id
  const guest = order && accessToken && order.accessToken === accessToken
  if (!order || !(owner || guest)) notFound()

  const steps = ORDER_STAGES.filter((s) => ['processing', 'confirmed', 'shipped', 'completed'].includes(s.value))
  const at = steps.findIndex((s) => s.value === order.status)
  const cancelled = order.status === 'cancelled' || order.status === 'refunded'

  return (
    <>
      {owner && (
        <Link className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-heading" href="/orders">
          <ChevronLeft className="size-4" /> Усі замовлення
        </Link>
      )}
      <div className="rounded-[var(--radius)] bg-card p-5 shadow-sm md:p-8">
        <h2 className="font-heading text-2xl font-bold text-heading">Замовлення №{order.orderNumber}</h2>
        <p className="mb-6 text-sm text-muted-foreground">
          від {new Date(order.createdAt).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' })}
        </p>
        {cancelled ? (
          <p className="w-fit rounded-full bg-destructive/10 px-4 py-1.5 text-sm font-semibold text-destructive">
            {order.status === 'refunded' ? 'Повернене' : 'Скасоване'}
          </p>
        ) : (
          <ol className="grid grid-cols-4 gap-1.5 sm:gap-2">
            {steps.map((s, i) => (
              <li className="flex flex-col gap-2" key={s.value}>
                <span className={cn('h-1.5 rounded-full', i <= at ? 'bg-primary' : 'bg-muted')} />
                <span className={cn('flex min-w-0 items-start gap-1 text-[11px] leading-tight break-words sm:text-sm', i <= at ? 'font-semibold text-heading' : 'text-muted-foreground')}>
                  {i <= at && <Check className="hidden size-3.5 shrink-0 text-primary sm:block" strokeWidth={3} />}
                  {s.label}
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
      <OrderDetails order={order} title="Склад замовлення" />
    </>
  )
}

export const metadata: Metadata = { title: 'Замовлення', robots: { index: false } }
