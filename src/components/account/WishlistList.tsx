// «Обране» inside the cabinet as a compact list (the big card grid stays on /wishlist for the header heart and
// guests): reads the browser wishlist (components/Wishlist), fetches those products from the REST API (published,
// card fields) and shows a row per product — a square photo, the title (a link), the price (the old one crossed out,
// «від» for products with variants), «В наявності» / «Немає в наявності», on the right «У кошик» (a simple product;
// after adding it reads «У кошику ✓» in the same place) or «Обрати варіант» (a link to the product), and «×» to
// take it out of the list. Above the rows: «N товарів», «Додати все в кошик» (simple in-stock products not yet in
// the cart) and «Відкрити як сторінку →» (/wishlist). Phones: the button goes under the price, «×» stays top-right.
// Loading: skeleton rows of the same height; empty: a dashed box with a way to the catalogue. Fixed-width buttons,
// so states swap without moving anything. Uses the ecommerce plugin's useCart, announceCartAdd, PriceTag, next/image.
'use client'

import type { Media } from '@/payload-types'
import type { ProductCardData } from '@/components/ProductCard'

import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { ArrowRight, Check, Heart, Loader2, X } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import React, { useEffect, useState } from 'react'
import { toast } from '@/lib/toast'

import { announceCartAdd } from '@/components/Cart/cartDrawer'
import { PriceTag } from '@/components/product/PriceTag'
import { Button } from '@/components/ui/button'
import { removeFromWishlist, useWishlist } from '@/components/Wishlist'
import { cn } from '@/utilities/cn'
import { useMounted } from '@/utilities/useBrowser'

const FIELDS = [
  'title',
  'slug',
  'gallery',
  'priceInUAH',
  'compareAtPriceInUAH',
  'enableVariants',
  'inventory',
]

const photo = (p: ProductCardData) => {
  const m = p.gallery?.[0]?.image
  return m && typeof m === 'object' ? ((m as Media).url ?? null) : null
}
const simple = (p: ProductCardData) => !p.enableVariants
const inStock = (p: ProductCardData) => !!p.enableVariants || (p.inventory ?? 0) > 0
const plural = (n: number) =>
  n % 10 === 1 && n % 100 !== 11
    ? 'товар'
    : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100)
      ? 'товари'
      : 'товарів'

const ROW =
  'grid grid-cols-[72px_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 py-4 sm:grid-cols-[80px_minmax(0,1fr)_auto_auto]'

export function WishlistList() {
  const items = useWishlist()
  const { cart, addItem } = useCart()
  const mounted = useMounted()
  const [fetched, setFetched] = useState<ProductCardData[] | null>(null)
  const [busy, setBusy] = useState<number | 'all' | null>(null)
  const ids = items.map((i) => i.id).join(',')

  // An empty list needs no request
  const products = ids ? fetched : []
  useEffect(() => {
    if (!mounted || !ids) return
    const ctrl = new AbortController()
    const qs = new URLSearchParams({
      depth: '1',
      limit: '100',
      'where[id][in]': ids,
      'where[_status][equals]': 'published',
    })
    for (const f of FIELDS) qs.set(`select[${f}]`, 'true')
    fetch(`/api/products?${qs}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : { docs: [] }))
      .then((d: { docs: ProductCardData[] }) => setFetched(d.docs))
      .catch(() => {})
    return () => ctrl.abort()
  }, [ids, mounted])

  if (!mounted || products === null)
    return <Skeleton count={Math.min(Math.max(items.length, 3), 6)} />

  // Wishlist order (newest first); products that no longer exist are skipped
  const shown = items
    .map((i) => products.find((p) => String(p.id) === String(i.id)))
    .filter((p): p is ProductCardData => !!p)

  if (!shown.length) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-(--radius) border border-dashed border-border bg-card px-6 py-14 text-center">
        <span className="grid size-16 place-items-center rounded-full bg-secondary text-primary">
          <Heart aria-hidden className="size-7" strokeWidth={1.6} />
        </span>
        <h3 className="mt-2 text-lg font-semibold text-heading">В обраному поки порожньо</h3>
        <p className="max-w-sm text-sm text-muted-foreground">
          Натисніть сердечко на товарі — і він зʼявиться тут, щоб повернутися до нього пізніше.
        </p>
        <Button asChild className="mt-3">
          <Link href="/shop">До каталогу</Link>
        </Button>
      </div>
    )
  }

  const inCart = new Set(
    (cart?.items ?? []).map((i) => (typeof i.product === 'object' ? i.product?.id : i.product)),
  )
  const addable = shown.filter((p) => simple(p) && inStock(p) && !inCart.has(p.id))

  async function add(p: ProductCardData) {
    await addItem({ product: p.id })
    announceCartAdd({
      productId: p.id,
      title: p.title,
      image: photo(p),
      price: p.priceInUAH ?? 0,
      quantity: 1,
    })
  }
  async function addOne(p: ProductCardData) {
    setBusy(p.id)
    try {
      await add(p)
    } catch {
      toast.error('Не вдалося додати товар. Спробуйте ще раз.')
    } finally {
      setBusy(null)
    }
  }
  async function addAll() {
    setBusy('all')
    try {
      for (const p of addable) await addItem({ product: p.id })
      toast.success(`Додано в кошик: ${addable.length} ${plural(addable.length)}`)
    } catch {
      toast.error('Не все вдалося додати. Спробуйте ще раз.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border pb-3">
        <p className="text-sm text-muted-foreground tabular-nums">
          {shown.length} {plural(shown.length)}
        </p>
        <div className="flex items-center gap-4 text-sm">
          {addable.length > 1 && (
            <button
              className="inline-flex items-center gap-1.5 font-medium text-primary underline-offset-4 hover:underline disabled:opacity-60"
              disabled={busy !== null}
              onClick={addAll}
              type="button"
            >
              {busy === 'all' && <Loader2 aria-hidden className="size-3.5 animate-spin" />}
              Додати все в кошик ({addable.length})
            </button>
          )}
          <Link
            className="inline-flex items-center gap-1 font-medium text-heading underline-offset-4 hover:underline"
            href="/wishlist"
          >
            Відкрити як сторінку
            <ArrowRight aria-hidden className="size-3.5" />
          </Link>
        </div>
      </div>

      <ul aria-label="Обрані товари" className="divide-y divide-border">
        {shown.map((p) => {
          const href = `/products/${p.slug}`
          const img = photo(p)
          const stock = inStock(p)
          const added = simple(p) && inCart.has(p.id)
          return (
            <li className={ROW} key={p.id}>
              <Link
                aria-hidden
                className="relative row-span-2 block size-18 overflow-hidden rounded-[10px] bg-secondary sm:row-span-1 sm:size-20"
                href={href}
                tabIndex={-1}
              >
                {img && <Image alt="" className="object-cover" fill sizes="80px" src={img} />}
              </Link>

              <div className="flex min-w-0 flex-col gap-1">
                <Link
                  className="line-clamp-2 text-[15px] leading-snug font-medium text-heading hover:text-primary"
                  href={href}
                >
                  {p.title}
                </Link>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <PriceTag
                    compareAt={p.enableVariants ? null : p.compareAtPriceInUAH}
                    prefix={p.enableVariants ? 'від' : undefined}
                    price={p.priceInUAH ?? 0}
                    size="sm"
                  />
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 text-xs',
                      stock ? 'text-muted-foreground' : 'text-sale',
                    )}
                  >
                    <span
                      aria-hidden
                      className={cn('size-1.5 rounded-full', stock ? 'bg-primary' : 'bg-sale')}
                    />
                    {stock ? 'В наявності' : 'Немає в наявності'}
                  </span>
                </div>
              </div>

              {/* The action: under the text on phones, its own column on wider screens; one width for every state */}
              <div className="col-start-2 sm:col-start-auto">
                {p.enableVariants ? (
                  <Button asChild className="w-full sm:w-36" size="sm" variant="outline">
                    <Link href={href}>Обрати варіант</Link>
                  </Button>
                ) : added ? (
                  <Button
                    asChild
                    className="w-full text-primary sm:w-36"
                    size="sm"
                    variant="outline"
                  >
                    <Link href="/checkout">
                      <Check aria-hidden className="size-4" /> У кошику
                    </Link>
                  </Button>
                ) : !stock ? (
                  // Sold out: a quiet grey plate instead of a faded green button
                  <span className="flex h-8 w-full items-center justify-center rounded-(--radius) bg-muted text-sm text-muted-foreground sm:w-36">
                    Немає
                  </span>
                ) : (
                  <Button
                    className="relative w-full sm:w-36"
                    disabled={busy !== null}
                    onClick={() => addOne(p)}
                    size="sm"
                    type="button"
                  >
                    <span className={busy === p.id ? 'invisible' : undefined}>У кошик</span>
                    {busy === p.id && (
                      <Loader2 aria-hidden className="absolute size-4 animate-spin" />
                    )}
                  </Button>
                )}
              </div>

              <button
                aria-label={`Прибрати з обраного: ${p.title}`}
                className="col-start-3 row-start-1 grid size-9 place-items-center self-start justify-self-end rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-heading sm:col-start-4 sm:self-center"
                onClick={() => removeFromWishlist(p.id)}
                title="Прибрати з обраного"
                type="button"
              >
                <X aria-hidden className="size-4" />
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function Skeleton({ count }: { count: number }) {
  return (
    <div aria-hidden className="flex flex-col">
      <div className="flex h-8.25 items-center border-b border-border pb-3">
        <span className="h-4 w-20 rounded bg-muted" />
      </div>
      <ul className="divide-y divide-border">
        {Array.from({ length: count }, (_, i) => (
          <li className={ROW} key={i}>
            <span className="row-span-2 size-18 animate-pulse rounded-[10px] bg-muted motion-reduce:animate-none sm:row-span-1 sm:size-20" />
            <span className="flex flex-col gap-2">
              <span className="h-4 w-3/4 rounded bg-muted" />
              <span className="h-4 w-1/3 rounded bg-muted" />
            </span>
            <span className="col-start-2 h-8 w-full rounded-(--radius) bg-muted sm:col-start-auto sm:w-36" />
            <span className="col-start-3 row-start-1 size-9 sm:col-start-4" />
          </li>
        ))}
      </ul>
    </div>
  )
}
