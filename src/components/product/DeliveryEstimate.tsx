// «Отримаєте завтра, 4 грудня, якщо замовите до 16:00» — one line with a truck icon, on the product page under the
// buy button and in the cart drawer. Computed in the browser (the visitor's current time; lib/deliveryEstimate with
// the shop's schedule from useDelivery), refreshed every minute; the line's height is reserved before it appears,
// so nothing moves. Client component; lucide icon.
'use client'

import { Truck } from 'lucide-react'
import React, { useEffect, useState } from 'react'

import { estimateDelivery, type Estimate } from '@/lib/deliveryEstimate'
import { useDelivery } from '@/providers/ShopSettings'
import { cn } from '@/utilities/cn'

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

export function DeliveryEstimate({
  className,
  compact,
}: {
  className?: string
  compact?: boolean
}) {
  const settings = useDelivery()
  const [e, setE] = useState<Estimate | null>(null)

  useEffect(() => {
    const tick = () => setE(estimateDelivery(settings))
    tick()
    const t = window.setInterval(tick, 60_000)
    return () => window.clearInterval(t)
  }, [settings])

  return (
    <p
      className={cn(
        'flex min-h-6 items-center gap-2 text-sm text-foreground',
        compact && 'min-h-5 text-[13px]',
        className,
      )}
    >
      <Truck
        aria-hidden
        className={cn('shrink-0 text-primary', compact ? 'size-4' : 'size-4.5')}
        strokeWidth={1.75}
      />
      {e ? (
        <>
          <span className={cn(compact && 'max-[420px]:hidden')}>
            Отримаєте{' '}
            <b className={cn('font-semibold text-heading', compact && 'whitespace-nowrap')}>
              {e.when.replace(/^(у|в|на|до) /, '$1 ')}, {e.date}
            </b>
            {e.orderBy ? `, ${e.orderBy}` : ''}
          </span>
          {/* The drawer footer on a narrow phone: just «У четвер, 10 грудня» beside «Продовжити покупки» (the whole
              sentence squeezed into three lines there and began with a lowercase «у») */}
          {compact && (
            <b className="font-semibold whitespace-nowrap text-heading min-[421px]:hidden">
              {cap(e.when.replace(/^(у|в|на|до) /, '$1 '))}, {e.date}
            </b>
          )}
        </>
      ) : (
        <span aria-hidden className="h-3.5 w-56 max-w-full rounded bg-muted" />
      )}
    </p>
  )
}
