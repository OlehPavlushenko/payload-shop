// «Додати до замовлення» in the checkout summary: 2–3 inexpensive products to add in one click (lib/recommendations
// .server checkoutAddons — what was bought with the cart's products, then the cart's carousel list, then the
// bestsellers; GET /next/cart/recommend?addons=1). A row: photo 48 px, title, price (old one crossed out) and an
// outline «+ Додати» (a round «+» on phones, so the names keep two lines) of a fixed width that turns into «✓ Додано» in the same place (and back if the product leaves
// the cart). The list is asked once (with the cart as it was then), so rows don't jump around while the buyer adds;
// three skeleton rows hold the place until it arrives. Hidden when the shop turned it off or there is nothing to
// offer. Uses the ecommerce plugin's useCart, next/image, formatUAH, sonner.
'use client'

import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { Check, Loader2, Plus } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import React, { useEffect, useState } from 'react'
import { toast } from '@/lib/toast'

import { formatUAH } from '@/lib/currency'
import type { Addon } from '@/lib/recommendations.server'
import { cn } from '@/utilities/cn'

export function CheckoutAddons({ inCart, className }: { inCart: number[]; className?: string }) {
  const { addItem } = useCart()
  const [items, setItems] = useState<Addon[] | null>(null)
  const [adding, setAdding] = useState<number | null>(null)
  const ready = inCart.length > 0

  // Asked once, as soon as the cart is known
  useEffect(() => {
    if (!ready || items) return
    let live = true
    fetch(`/next/cart/recommend?addons=1&ids=${inCart.join(',')}`)
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (d: { addons?: { enabled: boolean; items: Addon[] } } | null) =>
          live && setItems(d?.addons?.enabled ? d.addons.items : []),
      )
      .catch(() => live && setItems([]))
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready])

  if (items && !items.length) return null

  async function add(a: Addon) {
    setAdding(a.id)
    try {
      await addItem({ product: a.id })
    } catch {
      toast.error('Не вдалося додати товар. Спробуйте ще раз.')
    } finally {
      setAdding(null)
    }
  }

  return (
    <section aria-label="Додати до замовлення" className={cn('flex flex-col gap-2', className)}>
      <h3 className="text-sm font-semibold text-heading">Додати до замовлення</h3>
      <ul className="flex flex-col divide-y divide-border">
        {items
          ? items.map((a) => {
              const added = inCart.includes(a.id)
              return (
                <li className="flex items-center gap-3 py-2" key={a.id}>
                  <Link
                    aria-hidden
                    className="relative size-12 shrink-0 overflow-hidden rounded-[10px] bg-secondary"
                    href={`/products/${a.slug}`}
                    tabIndex={-1}
                  >
                    {a.image && (
                      <Image alt="" className="object-cover" fill sizes="48px" src={a.image} />
                    )}
                  </Link>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <Link
                      className="line-clamp-2 text-sm leading-snug font-medium text-pretty text-heading hover:text-primary"
                      href={`/products/${a.slug}`}
                    >
                      {a.title}
                    </Link>
                    <span className="text-sm tabular-nums">
                      <span className={a.compareAt ? 'font-semibold text-sale' : 'text-foreground'}>
                        {formatUAH(a.price)}
                      </span>
                      {a.compareAt && (
                        <s className="ml-1.5 text-xs text-muted-foreground">
                          {formatUAH(a.compareAt)}
                        </s>
                      )}
                    </span>
                  </div>
                  <button
                    aria-label={
                      added ? `${a.title} уже в замовленні` : `Додати до замовлення: ${a.title}`
                    }
                    className={cn(
                      'inline-flex size-9 shrink-0 items-center sm:w-[104px] justify-center gap-1.5 rounded-full border text-sm font-medium transition-colors disabled:opacity-70',
                      added
                        ? 'border-transparent bg-muted text-heading'
                        : 'border-border bg-card text-heading hover:border-primary hover:text-primary',
                    )}
                    disabled={added || adding !== null}
                    onClick={() => add(a)}
                    type="button"
                  >
                    {adding === a.id ? (
                      <Loader2 aria-hidden className="size-4 animate-spin" />
                    ) : added ? (
                      <>
                        <Check aria-hidden className="size-4 text-primary" strokeWidth={2.4} />
                        <span className="max-sm:sr-only">Додано</span>
                      </>
                    ) : (
                      <>
                        <Plus aria-hidden className="size-4" />
                        <span className="max-sm:sr-only">Додати</span>
                      </>
                    )}
                  </button>
                </li>
              )
            })
          : Array.from({ length: 3 }, (_, i) => (
              <li aria-hidden className="flex items-center gap-3 py-2" key={i}>
                <span className="size-12 shrink-0 rounded-[10px] bg-muted" />
                <span className="grid flex-1 gap-2">
                  <span className="h-3.5 w-4/5 rounded bg-muted" />
                  <span className="h-3.5 w-1/4 rounded bg-muted" />
                </span>
                <span className="h-9 w-26 rounded-full bg-muted" />
              </li>
            ))}
      </ul>
    </section>
  )
}
