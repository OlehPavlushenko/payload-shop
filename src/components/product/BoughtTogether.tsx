// «Часто купують разом» in the buy box (variant A of the design canvas): the product (its variant follows the picker)
// and up to 2 others — their photos in a row joined by «+» (an unchecked one fades), then a checklist with each one's
// variant select, «вистачає на …» and price; the total, and with the shop's set discount (CheckoutSettings «Комплект
// "Часто купують разом"», `percent`) the old sum crossed, «−10% разом» and the saving on the one filled button. Products
// marked «Без знижки за комплект» are offered but not discounted. The button adds one of each checked item, and with a
// discount also a claim { slug: together-<product id> } (lib/bundles, like «Збери набір») that the server checks
// against its own picks (lib/together.server) before the discount applies; then opens the cart drawer. Out-of-stock
// items are unchecked and disabled. Goods on an automatic promo show its price, and the total is the cart's own
// (./useTogetherPrice), as discounts don't add up; the saving is counted from the prices shown. Fixed-size rows and a reserved hint line, so nothing moves. Uses the ecommerce
// plugin's useCart, useProductSelection, PriceTag, openCartDrawer, next/image, sonner.
'use client'

import { pluralUk } from '@/lib/plural'
import type { Product } from '@/payload-types'

import { openCartDrawer } from '@/components/Cart/cartDrawer'
import { bundleDiscount, readClaims, writeClaims } from '@/lib/bundles'
import { formatUAH } from '@/lib/currency'
import { badgeFor, promoPrice } from '@/lib/discounts/promoBadges'
import { cn } from '@/utilities/cn'
import { usePromoBadges } from '@/providers/ShopSettings'
import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { Check, Plus } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import React, { useLayoutEffect, useRef, useState } from 'react'
import { toast } from '@/lib/toast'

import { PriceTag } from './PriceTag'
import { useProductSelection } from './useProductSelection'
import { useTogetherPrice } from './useTogetherPrice'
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
  categories?: number[]
  inventory: number
  /** In-stock variants, cheapest first; empty for a product without variants. */
  variants: BoughtVariant[]
  /** «Вистачає на» (product landing.supply), e.g. «15 днів». */
  supply?: string | null
  /** «Без знижки за комплект». */
  noDiscount?: boolean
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
  categories?: unknown
  available: boolean
  current?: boolean
  variantLabel?: string
  variants?: BoughtVariant[]
  supply?: string | null
  noDiscount?: boolean
}

const goods = (n: number) => pluralUk(n, ['товар', 'товари', 'товарів'])

export function BoughtTogether({
  product,
  items,
  percent = 0,
  supply,
  noDiscount,
}: {
  product: Product
  items: BoughtItem[]
  /** The shop's set discount, % (0 = none). */
  percent?: number
  /** This product's «Вистачає на». */
  supply?: string | null
  /** This product is «Без знижки за комплект». */
  noDiscount?: boolean
}) {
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

  const firstImage = product.gallery?.find(
    (g) => typeof g.image === 'object' && g.image?.url,
  )?.image
  // The chosen variant's own photo (the blue shaker for «Синій»), else the product's first photo
  const chosenIDs = (sel.selectedVariant?.options ?? []).map((o) =>
    String(typeof o === 'object' ? o.id : o),
  )
  const variantPhoto = optionPhotos(product.gallery).find((p) =>
    chosenIDs.includes(String(p.optionId)),
  )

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
      categories: product.categories,
      available: sel.inventory > 0,
      current: true,
      variantLabel: sel.optionsLabel || undefined,
      supply,
      noDiscount,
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
        categories: item.categories,
        available: v ? v.inventory > 0 : item.inventory > 0,
        variants: item.variants.length > 1 ? item.variants : undefined,
        supply: item.supply,
        noDiscount: item.noDiscount,
      }
    }),
  ]

  // Unset = checked when available (everything available starts checked, like the theme).
  const isOn = (r: Row) => r.available && (checked[r.key] ?? r.available)
  const picked = rows.filter(isOn)
  // Automatic promotions: a unit's lowered price in its row
  const badges = usePromoBadges()
  const promoOf = (r: Row) =>
    badgeFor(badges, {
      id: r.product,
      categories: r.categories,
      onSale: (r.compareAt ?? 0) > (r.price ?? 0),
    })
  const shownPrice = (r: Row) => promoPrice(promoOf(r), r.price) ?? r.price ?? 0
  const base = picked.reduce((sum, r) => sum + (r.price ?? 0), 0)
  const total = picked.reduce((sum, r) => sum + shownPrice(r), 0)
  // The set discount: from 2 discountable products (the server counts the same way, lib/together.server)
  const setRows = picked.filter((r) => !r.noDiscount)
  const setSaving =
    percent > 0 && setRows.length >= 2
      ? bundleDiscount(
          setRows.reduce((sum, r) => sum + (r.price ?? 0), 0),
          percent,
        )
      : 0
  const claim = setSaving
    ? {
        slug: `together-${product.id}`,
        products: picked.map((r) => r.product),
        variants: picked.map((r) => r.variant ?? null),
      }
    : null
  const onPromo = picked.some((r) => promoOf(r))
  const counted = useTogetherPrice(picked, claim, onPromo)
  const final = counted ?? Math.min(total, base - setSaving)
  const saving = Math.max(0, total - final)
  const savingPercent = onPromo && total > 0 ? Math.round((saving / total) * 100) : percent
  const discountable = percent > 0 && rows.filter((r) => r.available && !r.noDiscount).length >= 2

  async function addAll() {
    setAdding(true)
    try {
      for (const r of picked) {
        await addRef.current({ product: r.product, variant: r.variant })
        await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)))
      }
      // One claim per main product: a new press replaces the old set
      if (claim) writeClaims([...readClaims().filter((c) => c.slug !== claim.slug), claim])
      openCartDrawer()
    } catch {
      toast.error('Не вдалося додати товари. Спробуйте ще раз.')
    } finally {
      setAdding(false)
    }
  }

  if (!items.length) return null

  return (
    <section aria-labelledby="bought-together-title" className="scroll-mt-28" id="together">
      <h2
        className="mb-3 font-sans text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase"
        id="bought-together-title"
      >
        {discountable ? 'Разом вигідніше' : 'Часто купують разом'}
      </h2>
      <div className="rounded-lg border border-border bg-card p-4 sm:p-5">
        {/* The set at a glance: photos joined by «+», an unchecked one faded */}
        <div aria-hidden className="mb-4 flex items-center justify-center gap-1.5 sm:gap-2">
          {rows.map((r, i) => (
            <React.Fragment key={r.key}>
              {i > 0 && <Plus className="size-4 shrink-0 text-muted-foreground" strokeWidth={2} />}
              <Link
                className={cn(
                  'relative aspect-square w-full max-w-28 min-w-0 overflow-hidden rounded-[10px] bg-secondary transition-opacity',
                  !isOn(r) && 'opacity-35',
                )}
                href={r.href}
                tabIndex={-1}
              >
                {r.image && (
                  <Image alt="" className="object-cover" fill sizes="112px" src={r.image} />
                )}
              </Link>
            </React.Fragment>
          ))}
        </div>
        <ul className="flex flex-col gap-3">
          {rows.map((r) => (
            <li className="flex flex-col gap-0.5" key={r.key}>
              {/* The product of this page, named above its row so the checkbox and price stay level with the title */}
              {r.current && (
                <span className="pl-9 text-[11px] font-semibold tracking-[0.06em] text-muted-foreground uppercase">
                  Цей товар
                </span>
              )}
              <div className="flex items-start gap-3">
                <label className="relative mt-px flex size-6 shrink-0 cursor-pointer items-center justify-center">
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
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <Link
                    className="line-clamp-2 text-[14px] leading-snug text-balance text-heading hover:text-primary"
                    href={r.href}
                  >
                    {r.title}
                    {r.current && r.variantLabel && (
                      <span className="text-muted-foreground"> · {r.variantLabel}</span>
                    )}
                  </Link>
                  {(r.variants || r.supply || !r.available) && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      {r.variants && (
                        <select
                          aria-label={`Варіант: ${r.title}`}
                          className="h-8 w-auto max-w-full rounded-tight border border-input bg-card px-2 text-base text-heading outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:h-8 sm:text-xs"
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
                      {r.supply && (
                        <span className="text-xs text-muted-foreground">
                          Вистачає на {r.supply}
                        </span>
                      )}
                      {!r.available && (
                        <span className="text-xs text-muted-foreground">Немає в наявності</span>
                      )}
                    </div>
                  )}
                </div>
                <PriceTag
                  className="shrink-0 justify-end"
                  compareAt={r.price && shownPrice(r) < r.price ? r.price : r.compareAt}
                  price={r.price ? shownPrice(r) : r.price}
                  size="sm"
                />
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex flex-col gap-3 border-t border-border pt-4">
          <div aria-live="polite" className="flex min-h-7 items-baseline gap-x-2 whitespace-nowrap">
            <span className="text-sm text-foreground">Разом:</span>
            <strong className="text-xl font-semibold text-heading tabular-nums">
              {formatUAH(final)}
            </strong>
            {saving > 0 && (
              <>
                <s className="text-sm text-muted-foreground tabular-nums">{formatUAH(total)}</s>
                <span className="rounded-full bg-sale px-2 py-0.5 text-xs font-semibold text-white">
                  −{savingPercent}%
                </span>
              </>
            )}
          </div>
          <button
            data-floating-avoid=""
            className="h-12 w-full rounded-(--btn-radius) bg-primary px-4 text-sm font-semibold text-primary-foreground outline-none transition-colors hover:bg-primary-hover focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50"
            disabled={!picked.length || adding || isLoading}
            onClick={addAll}
            type="button"
          >
            {picked.length === 1
              ? 'У кошик'
              : `Додати ${picked.length} ${goods(picked.length)}${saving ? ` · економія ${formatUAH(saving)}` : ''}`}
          </button>
          {/* Reserved line: what the discount needs (no jump when it appears) */}
          {discountable && (
            <p className="min-h-8 text-xs text-balance text-muted-foreground sm:min-h-4">
              {saving
                ? onPromo
                  ? 'Ця ж сума буде й у кошику.'
                  : 'Знижка за комплект діє й у кошику.'
                : setSaving
                  ? 'Ціни вже з акційною знижкою, вона не менша за знижку комплекту.'
                  : `Від 2 товарів разом — −${percent}% за комплект.`}
            </p>
          )}
        </div>
      </div>
    </section>
  )
}
