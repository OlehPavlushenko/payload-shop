// One order in the buyer's cabinet (server component): «№1014 · 3 грудня 2026» with the stage as a coloured pill,
// up to four product photos (+N), the goods in a line, the payment state, the sum, and the actions — «Деталі»,
// «Відстежити посилку» once there is a ТТН (Nova Poshta tracking), «Повторити замовлення» (RepeatOrderButton).
// Uses OrderDetails' labels, formatUAH, next/image, next/link, lucide icons.
import { ChevronRight, Truck } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import React from 'react'

import { Button } from '@/components/ui/button'
import { stageLabel } from '@/lib/checkout/options'
import type { OrderLine } from '@/lib/checkout/placeOrder.server'
import { formatUAH } from '@/lib/currency'
import type { Order } from '@/payload-types'
import { cn } from '@/utilities/cn'

import { PAY_LABEL, trackLink } from './OrderDetails'
import { RepeatOrderButton } from './RepeatOrderButton'

export const STAGE_TONE: Record<string, string> = {
  processing: 'bg-amber-100 text-amber-900',
  confirmed: 'bg-sky-100 text-sky-900',
  shipped: 'bg-violet-100 text-violet-900',
  completed: 'bg-primary/15 text-primary',
  cancelled: 'bg-destructive/10 text-destructive',
  partiallyRefunded: 'bg-amber-500/10 text-amber-700',
  refunded: 'bg-destructive/10 text-destructive',
}

const date = (s: string) =>
  new Date(s).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' })

export function OrderCard({ order }: { order: Order }) {
  const lines = (order.lines ?? []) as OrderLine[]
  const count = lines.reduce((s, l) => s + l.quantity, 0)
  const track = trackLink(order)
  const names = lines.map((l) => l.title).join(', ')
  const cancelled = order.status === 'cancelled' || order.status === 'refunded'

  return (
    <article className="rounded-(--radius) border border-border bg-card shadow-[0_1px_2px_rgb(31_51_32/0.04)] transition-shadow hover:shadow-[0_8px_24px_rgb(31_51_32/0.08)]">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border px-4 py-3 md:px-6">
        <Link
          className="font-semibold text-heading hover:text-primary"
          href={`/orders/${order.id}`}
        >
          Замовлення №{order.orderNumber}
        </Link>
        <span className="text-sm text-muted-foreground">{date(order.createdAt)}</span>
        <span
          className={cn(
            'ml-auto rounded-full px-2.5 py-0.5 text-xs font-semibold',
            STAGE_TONE[order.status ?? 'processing'],
          )}
        >
          {stageLabel(order.status)}
        </span>
      </header>

      <div className="grid gap-4 px-4 py-4 md:grid-cols-[auto_minmax(0,1fr)_auto] md:items-center md:gap-6 md:px-6">
        <Link
          aria-label={`Замовлення №${order.orderNumber}`}
          className="flex gap-2"
          href={`/orders/${order.id}`}
        >
          {lines.slice(0, 4).map((l, i) => (
            <span
              className="relative size-14 shrink-0 overflow-hidden rounded-[calc(var(--radius)*0.6)] bg-secondary md:size-16"
              key={i}
            >
              {l.image && <Image alt="" className="object-cover" fill sizes="64px" src={l.image} />}
              {i === 3 && lines.length > 4 && (
                <span className="absolute inset-0 grid place-items-center bg-heading/60 text-sm font-semibold text-background">
                  +{lines.length - 3}
                </span>
              )}
            </span>
          ))}
        </Link>
        <div className="min-w-0 text-sm">
          <p className="line-clamp-2 text-heading">{names}</p>
          <p className="mt-1 text-muted-foreground">
            {count} шт. · {PAY_LABEL[order.paymentStatus ?? 'pending']}
            {order.delivery?.waybill && (
              <>
                {' · '}ТТН{' '}
                <span className="text-heading tabular-nums">{order.delivery.waybill}</span>
              </>
            )}
          </p>
        </div>
        <b className="text-xl text-heading tabular-nums md:text-right">
          {formatUAH(order.amount ?? 0)}
        </b>
      </div>

      <footer className="flex flex-wrap gap-2 border-t border-border px-4 py-3 md:px-6">
        {track && !cancelled && (
          <Button asChild size="sm">
            <a href={track} rel="noreferrer" target="_blank">
              <Truck aria-hidden className="size-4" />
              Відстежити посилку
            </a>
          </Button>
        )}
        <RepeatOrderButton lines={lines} size="sm" />
        <Button asChild className="ml-auto" size="sm" variant="ghost">
          <Link href={`/orders/${order.id}`}>
            Деталі
            <ChevronRight aria-hidden className="size-4" />
          </Link>
        </Button>
      </footer>
    </article>
  )
}
