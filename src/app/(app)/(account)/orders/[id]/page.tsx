// /orders/<id>: one order for its buyer — the signed-in owner, or a guest with the order's secret token
// (?accessToken=…, from the order link / find-order). The stage as a step line (Нове → Підтверджене → Відправлене
// → Отримане, or «Скасоване») under the number with the stage pill and the actions (Відстежити посилку once there
// is a ТТН, Повторити замовлення), then OrderDetails (lines, totals, delivery with the ТТН, payment). Anyone else
// → 404. Uses the Payload Local API, lib/checkout/options, OrderCard's stage colours and RepeatOrderButton.
import configPromise from '@payload-config'
import { Check, ChevronLeft, Truck } from 'lucide-react'
import type { Metadata } from 'next'
import { headers as getHeaders } from 'next/headers.js'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { STAGE_TONE } from '@/components/order/OrderCard'
import { OrderDetails, trackLink } from '@/components/order/OrderDetails'
import { featureOn } from '@/lib/features'
import { orderSubs } from '@/lib/orders/orderSubs.server'
import { RepeatOrderButton } from '@/components/order/RepeatOrderButton'
import { Button } from '@/components/ui/button'
import type { OrderLine } from '@/lib/checkout/placeOrder.server'
import { stageLabel } from '@/lib/checkout/options'
import { ORDER_STAGES } from '@/lib/checkout/options'
import { cn } from '@/utilities/cn'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ accessToken?: string }> }

export default async function OrderPage({ params, searchParams }: Props) {
  const { id } = await params
  const { accessToken = '' } = await searchParams
  const payload = await getPayload({ config: configPromise })
  const { user } = await payload.auth({ headers: await getHeaders() })

  const order = await payload
    .findByID({ collection: 'orders', id: Number(id), depth: 0, overrideAccess: true })
    .catch(() => null)
  const owner =
    order &&
    user &&
    (typeof order.customer === 'object' ? order.customer?.id : order.customer) === user.id
  const guest = order && accessToken && order.accessToken === accessToken
  if (!order || !(owner || guest)) notFound()

  const steps = ORDER_STAGES.filter((s) =>
    ['processing', 'confirmed', 'shipped', 'completed'].includes(s.value),
  )
  const at = steps.findIndex((s) => s.value === order.status)
  const cancelled = order.status === 'cancelled' || order.status === 'refunded'
  const track = trackLink(order)

  return (
    <>
      {owner && (
        <Link
          className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-heading"
          href="/orders"
        >
          <ChevronLeft className="size-4" /> Усі замовлення
        </Link>
      )}
      <div className="rounded-(--radius) border border-border bg-card p-5 md:p-8">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-heading text-2xl font-bold text-heading">
                Замовлення №{order.orderNumber}
              </h1>
              <span
                className={cn(
                  'rounded-full px-2.5 py-0.5 text-xs font-semibold',
                  STAGE_TONE[order.status ?? 'processing'],
                )}
              >
                {stageLabel(order.status)}
              </span>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              від{' '}
              {new Date(order.createdAt).toLocaleDateString('uk-UA', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {track && !cancelled && (
              <Button asChild>
                <a href={track} rel="noreferrer" target="_blank">
                  <Truck aria-hidden className="size-4" />
                  Відстежити посилку
                </a>
              </Button>
            )}
            {owner && <RepeatOrderButton lines={(order.lines ?? []) as OrderLine[]} />}
          </div>
        </div>
        {cancelled ? (
          <p className="w-fit rounded-full bg-destructive/10 px-4 py-1.5 text-sm font-semibold text-destructive">
            {order.status === 'refunded' ? 'Повернене' : 'Скасоване'}
          </p>
        ) : (
          <ol className="grid grid-cols-4 gap-1.5 sm:gap-2">
            {steps.map((s, i) => (
              <li className="flex flex-col gap-2" key={s.value}>
                <span className={cn('h-1.5 rounded-full', i <= at ? 'bg-primary' : 'bg-muted')} />
                <span
                  className={cn(
                    'flex min-w-0 items-start gap-1 text-[11px] leading-tight wrap-break-word hyphens-auto sm:text-sm',
                    i <= at ? 'font-semibold text-heading' : 'text-muted-foreground',
                  )}
                >
                  {i <= at && (
                    <Check
                      className="hidden size-3.5 shrink-0 text-primary sm:block"
                      strokeWidth={3}
                    />
                  )}
                  {s.label}
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
      <OrderDetails
        order={order}
        subs={featureOn('subscriptions') ? await orderSubs(payload, order) : []}
        title="Склад замовлення"
      />
    </>
  )
}

export const metadata: Metadata = { title: 'Замовлення', robots: { index: false } }
