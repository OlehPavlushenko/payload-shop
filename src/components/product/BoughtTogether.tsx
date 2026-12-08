// «Часто купують разом» in the buy box, like the theme's bought_together block: this product (its variant
// follows the picker) and up to 2 others, each with a checkbox, photo, title and price (a product with
// variants gets a select of its in-stock variants, the cheapest first — like the theme's variant select);
// the running total «Разом: …» and one outline button «Додати N у кошик» that adds one of each checked
// item, then opens the cart drawer. Out-of-stock items are unchecked and disabled. Fixed-size rows, so
// checking or switching variants doesn't move anything. Uses the ecommerce plugin's useCart,
// useProductSelection, PriceTag, openCartDrawer, next/image, sonner.
'use client'

import type { Product } from '@/payload-types'

import { openCartDrawer } from '@/components/Cart/cartDrawer'
import { formatUAH } from '@/lib/currency'
import { cn } from '@/utilities/cn'
import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { Check } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import React, { useLayoutEffect, useRef, useState } from 'react'
import { toast } from 'sonner'

import { PriceTag } from './PriceTag'
import { useProductSelection } from './useProductSelection'
import { optionPhotos } from './variantPhotos'

export type BoughtVariant = {
  id: number
  label: string
  price: number
  compareAt?: number | null
  inventory: number
}

export type BoughtItem = {
  id: number
  title: string
  slug: string
  image?: string | null
  price?: number | null
  compareAt?: number | null
  inventory: number
  /** In-stock variants, cheapest first; empty for a product without variants. */
  variants: BoughtVariant[]
}

type Row = {
  key: string
  product: number
  variant?: number
  title: string
  href: string
  image?: string | null
  price?: number | null
  compareAt?: number | null
  available: boolean
  current?: boolean
  variantLabel?: string
  variants?: BoughtVariant[]
}

export function BoughtTogether({ product, items }: { product: Product; items: BoughtItem[] }) {
  const { addItem, isLoading } = useCart()
  // The plugin's addItem reads the cart id from its render: call the latest one after each re-render,
  // or the first add (which creates the cart) and the next ones would each make a new cart.
  const addRef = useRef(addItem)
  useLayoutEffect(() => {
    addRef.current = addItem
  })
  const sel = useProductSelection(product)
  const [checked, setChecked] = useState<Record<string, boolean>>({})
  const [chosen, setChosen] = useState<Record<number, number>>({})
  const [adding, setAdding] = useState(false)

  const firstImage = product.gallery?.find((g) => typeof g.image === 'object' && g.image?.url)?.image
  // The chosen variant's own photo (the blue shaker for «Синій»), else the product's first photo
  const chosenIDs = (sel.selectedVariant?.options ?? []).map((o) => String(typeof o === 'object' ? o.id : o))
  const variantPhoto = optionPhotos(product.gallery).find((p) => chosenIDs.includes(String(p.optionId)))

  const rows: Row[] = [
    {
      key: 'current',
      product: product.id,
      variant: sel.selectedVariant?.id,
      title: product.title,
      href: `/products/${product.slug}`,
      image: variantPhoto?.url ?? (typeof firstImage === 'object' ? firstImage?.url : null),
      price: sel.price,
      compareAt: sel.compareAt,
      available: sel.inventory > 0,
      current: true,
      variantLabel: sel.optionsLabel || undefined,
    },
    ...items.map((item): Row => {
      const v = item.variants.find((x) => x.id === chosen[item.id]) ?? item.variants[0]
      return {
        key: String(item.id),
        product: item.id,
        variant: v?.id,
        title: item.title,
        href: `/products/${item.slug}`,
        image: item.image,
        price: v ? v.price : item.price,
        compareAt: v ? v.compareAt : item.compareAt,
        available: v ? v.inventory > 0 : item.inventory > 0,
        variants: item.variants.length > 1 ? item.variants : undefined,
      }
    }),
  ]

  // Unset = checked when available (everything available starts checked, like the theme).
  const isOn = (r: Row) => r.available && (checked[r.key] ?? r.available)
  const picked = rows.filter(isOn)
  const total = picked.reduce((sum, r) => sum + (r.price ?? 0), 0)

  async function addAll() {
    setAdding(true)
    try {
      for (const r of picked) {
        await addRef.current({ product: r.product, variant: r.variant })
        await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)))
      }
      openCartDrawer()
    } catch {
      toast.error('Не вдалося додати товари. Спробуйте ще раз.')
    } finally {
      setAdding(false)
    }
  }

  if (!items.length) return null

  return (
    <section aria-labelledby="bought-together-title">
      <h2
        className="mb-3 font-sans text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase"
        id="bought-together-title"
      >
        Часто купують разом
      </h2>
      <div className="rounded-[var(--radius)] border border-border bg-card px-4 sm:px-5">
        <ul className="flex flex-col gap-4 py-4">
          {rows.map((r) => (
            <li className="flex items-center gap-3" key={r.key}>
              <label className="relative flex size-6 shrink-0 cursor-pointer items-center justify-center">
                <input
                  checked={isOn(r)}
                  className="peer size-5 cursor-pointer appearance-none rounded-[6px] border border-input bg-card outline-none transition-colors checked:border-primary checked:bg-primary focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={!r.available}
                  onChange={(e) => setChecked((c) => ({ ...c, [r.key]: e.target.checked }))}
                  type="checkbox"
                />
                <Check
                  aria-hidden
                  className="pointer-events-none absolute size-3.5 text-primary-foreground opacity-0 peer-checked:opacity-100"
                  strokeWidth={3}
                />
                <span className="sr-only">Додати «{r.title}»</span>
              </label>
              <Link
                aria-hidden
                className="relative size-14 shrink-0 overflow-hidden rounded-[10px] bg-secondary"
                href={r.href}
                tabIndex={-1}
              >
                {r.image && <Image alt="" className="object-cover" fill sizes="56px" src={r.image} />}
              </Link>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <Link
                  className="line-clamp-2 text-[13px] leading-snug text-heading hover:text-primary"
                  href={r.href}
                >
                  {r.current && <b className="font-semibold">Цей товар: </b>}
                  {r.title}
                  {r.current && r.variantLabel && (
                    <span className="text-muted-foreground"> · {r.variantLabel}</span>
                  )}
                </Link>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  {r.variants && (
                    <select
                      aria-label={`Варіант: ${r.title}`}
                      className="h-9 max-w-full rounded-[8px] border border-input bg-card px-2 text-base sm:h-8 sm:text-xs text-heading outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                      onChange={(e) =>
                        setChosen((c) => ({ ...c, [r.product]: Number(e.target.value) }))
                      }
                      value={r.variant}
                    >
                      {r.variants.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                  )}
                  <PriceTag compareAt={r.compareAt} price={r.price} size="sm" />
                </div>
              </div>
            </li>
          ))}
        </ul>
        <div className="flex items-center justify-between gap-3 border-t border-border py-4">
          <p aria-live="polite" className="text-sm text-foreground">
            Разом:{' '}
            <strong className="text-base font-semibold text-heading tabular-nums">{formatUAH(total)}</strong>
          </p>
          <button
            className={cn(
              'h-11 shrink-0 rounded-[var(--btn-radius)] border border-border bg-card px-5 text-sm font-medium text-heading outline-none transition-colors hover:border-heading focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50',
            )}
            disabled={!picked.length || adding || isLoading}
            onClick={addAll}
            type="button"
          >
            {picked.length === 1 ? 'У кошик' : `Додати ${picked.length} у кошик`}
          </button>
        </div>
      </div>
    </section>
  )
}
