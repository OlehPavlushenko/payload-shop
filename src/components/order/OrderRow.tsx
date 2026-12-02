// One order in the buyer's account list (server component): number and date, the stage as a coloured label, up to
// four product photos, the sum and, once sent, the ТТН with a tracking link; the whole card opens the order
// (/orders/<id>). Uses OrderDetails' labels, formatUAH, next/image, next/link.
import Image from 'next/image'
import Link from 'next/link'
import React from 'react'

import { stageLabel } from '@/lib/checkout/options'
import type { OrderLine } from '@/lib/checkout/placeOrder.server'
import { formatUAH } from '@/lib/currency'
import type { Order } from '@/payload-types'
import { cn } from '@/utilities/cn'

import { PAY_LABEL, trackLink } from './OrderDetails'

const TONE: Record<string, string> = {
  processing: 'bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200',
  confirmed: 'bg-secondary text-heading',
  shipped: 'bg-secondary text-heading',
  completed: 'bg-primary/15 text-primary',
  cancelled: 'bg-destructive/10 text-destructive',
  refunded: 'bg-destructive/10 text-destructive',
}

export function OrderRow({ order }: { order: Order }) {
  const lines = (order.lines ?? []) as OrderLine[]
  const count = lines.reduce((s, l) => s + l.quantity, 0)
  const track = trackLink(order)
  return (
    <article className="relative flex flex-wrap items-center gap-x-6 gap-y-3 rounded-[var(--radius)] border border-border bg-card p-4 transition-colors hover:border-primary/50 md:p-5">
      <div className="min-w-[150px]">
        <Link className="font-semibold text-heading after:absolute after:inset-0 hover:text-primary" href={`/orders/${order.id}`}>
          Замовлення №{order.orderNumber}
        </Link>
        <p className="text-xs text-muted-foreground">
          {new Date(order.createdAt).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' })}
        </p>
        <span className={cn('mt-1.5 inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold', TONE[order.status ?? 'processing'])}>
          {stageLabel(order.status)}
        </span>
      </div>
      <div className="flex -space-x-2">
        {lines.slice(0, 4).map((l, i) => (
          <span className="relative size-11 overflow-hidden rounded-[8px] border-2 border-card bg-secondary" key={i}>
            {l.image && <Image alt="" className="object-cover" fill sizes="44px" src={l.image} />}
          </span>
        ))}
      </div>
      <div className="flex-1 text-sm text-muted-foreground">
        {count} шт. · {PAY_LABEL[order.paymentStatus ?? 'pending']}
        {order.delivery?.waybill && (
          <span className="block">
            ТТН <b className="text-heading tabular-nums">{order.delivery.waybill}</b>
            {track && (
              <a className="relative z-10 ml-2 text-primary underline underline-offset-2" href={track} rel="noreferrer" target="_blank">
                відстежити
              </a>
            )}
          </span>
        )}
      </div>
      <b className="text-lg text-heading tabular-nums">{formatUAH(order.amount ?? 0)}</b>
    </article>
  )
}
