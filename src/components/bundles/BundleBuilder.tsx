// «Збери свій набір» builder (client, /bundle/<slug>), one page, no wizard. Left: the rules as a ladder of tiers
// (phones; desktops have it in the panel), category tabs when the products fall into 2+ of the shop's categories,
// and the products as cards — tap the photo for a quick look (photo, price, short text, link to the product), the
// full-width button puts the product in the set or takes it out («+ У набір» / «✓ У наборі»); with the set full or
// the product sold out the button stays, greyed, with the reason. Right on desktops (sticky): the set as a box of
// slots (thumbnails, × to remove; empty ones numbered), the tier ladder with the reached tiers filled, «Ще 1 товар —
// і −15% на весь набір», the sum, the discount in hryvnias and the total, and the button. On phones the set is one
// compact bar at the bottom (mini slots, count and discount, total, button) that opens the full panel as a sheet.
// «Додати набір у кошик» puts the products in the cart (Cart/useAddMany) and remembers the set as a claim
// (lib/bundles), so the cart and the order count its discount; then «Набір у кошику ✓» with «До кошика» and «Зібрати
// ще один». Edit mode (?edit=<claim index>, from the cart's «Змінити»): a banner, the set opens with its products and
// «Зберегти зміни» changes that set — new products go into the cart, removed ones leave it (one unit each). Without
// it, a set of this builder already in the cart is offered for editing. The picks survive leaving the page (session
// storage) until the set is added. Nothing moves when states change: lines and buttons have reserved room.
// «Зробити подарунком» (when the «Набори-конструктори» global offers it): a row in the panel opens GiftDialog —
// packaging (a product of the shop, added to the cart as its own line, its price in «Разом») and the card text; both
// go into the claim (claim.gift), so the cart shows them and the order carries them to the manager.
// «Почати з готового»: the builder's ready sets as cards above the products (title, photos, «N товарів · −X%»); a tap
// puts that set in the panel (variant products: the first variant in stock), the buyer can change it after.
// A gift for a full set (def.gift): a gift mark on the last tier, a line under the ladder and the hint name it; the
// cart adds it at 1 ₴ (lib/discounts/engine).
'use client'

import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { Check, ChevronRight, ChevronUp, Gift, Minus, Plus, X } from 'lucide-react'
import Link from 'next/link'
import React, { useMemo, useState } from 'react'

import { openCartDrawer } from '@/components/Cart/cartDrawer'
import { useAddMany } from '@/components/Cart/useAddMany'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { track } from '@/lib/analytics'
import {
  addClaim,
  bundleDiscount,
  bundlePercent,
  itemKey,
  nextTier,
  readClaims,
  updateClaim,
  type BundleClaim,
  type BundleDef,
  type BundleGift,
  type BundleItem,
  type BundleTier,
} from '@/lib/bundles'
import type { GiftOffer } from '@/lib/bundles.server'

import { GiftDialog } from './GiftDialog'
import { formatUAH } from '@/lib/currency'
import { cn } from '@/utilities/cn'
import { useMounted } from '@/utilities/useBrowser'
import { sizedImage } from '@/utilities/sizedImage'

export type BundleProduct = {
  id: number
  title: string
  slug: string
  image: string | null
  price: number
  rating: number
  inStock: boolean
  /** A short text for the quick look (the product's SEO description). */
  text: string
  categories: number[]
  /** Its variants when the builder takes products with variants (price = the cheapest, «від»). */
  variants: BundleVariant[]
}
export type BundleVariant = {
  id: number
  label: string
  price: number
  inStock: boolean
  image: string | null
}
/** A unit in the set as shown: the product, its variant, the price and the name with the variant. */
type Unit = BundleItem & {
  p: BundleProduct
  v: BundleVariant | null
  price: number
  title: string
  image: string | null
}
export type BundleTab = { id: number; title: string; count: number }
export type BundlePresetView = { title: string; products: number[] }

const DRAFT = (slug: string) => `bh-bundle-draft-${slug}`
const GIFT_DRAFT = (slug: string) => `bh-bundle-gift-${slug}`
/** a minus b, counting repeats (what an edit added or took away). */
const minus = (a: BundleItem[], b: BundleItem[]) => {
  const left = new Map<string, number>()
  for (const i of b) left.set(itemKey(i), (left.get(itemKey(i)) ?? 0) + 1)
  return a.filter((i) => {
    const n = left.get(itemKey(i)) ?? 0
    if (n > 0) left.set(itemKey(i), n - 1)
    return n === 0
  })
}
const toItems = (c: { products: number[]; variants?: (number | null)[] }): BundleItem[] =>
  c.products.map((product, i) => ({ product, variant: c.variants?.[i] ?? null }))
const sameGift = (a: BundleGift | null, b: BundleGift | null) =>
  (a?.wrap ?? null) === (b?.wrap ?? null) && (a?.card ?? '') === (b?.card ?? '') && !!a === !!b
const items = (n: number) => (n === 1 ? 'товар' : n >= 2 && n <= 4 ? 'товари' : 'товарів')

export function BundleBuilder({
  def,
  products,
  edit,
  tabs = [],
  gift: offer = null,
  presets = [],
}: {
  def: BundleDef
  products: BundleProduct[]
  edit?: number | null
  tabs?: BundleTab[]
  gift?: GiftOffer | null
  presets?: BundlePresetView[]
}) {
  // The set's units in the order they were added (a product may repeat, a variant product carries its variant)
  const [picked, setPicked] = useState<BundleItem[]>([])
  const repeat = Math.max(1, def.repeat ?? 1)
  // The set as a gift (null: not a gift); the dialog that sets it
  const [gift, setGift] = useState<BundleGift | null>(null)
  const [giftOpen, setGiftOpen] = useState(false)
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle')
  const [added, setAdded] = useState(0)
  const [tab, setTab] = useState<number | null>(null)
  const [look, setLook] = useState<BundleProduct | null>(null)
  const [sheet, setSheet] = useState(false)
  const addMany = useAddMany()
  const { cart, decrementItem } = useCart()
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products])
  // The set being edited (its index in the stored claims and its products then), or a set of this builder in the cart
  const [editing, setEditing] = useState<{
    index: number
    items: BundleItem[]
    gift: BundleGift | null
  } | null>(null)
  const [existing, setExisting] = useState<number | null>(null)
  // Once in the browser (claims and the draft live in browser storage), and again if the builder changes: read them
  // (adjusted while rendering, not in an effect)
  const mounted = useMounted()
  const [readFor, setReadFor] = useState<{
    byId: Map<number, BundleProduct>
    max: number
    slug: string
    edit?: number | null
  } | null>(null)
  if (
    mounted &&
    (!readFor ||
      readFor.byId !== byId ||
      readFor.max !== def.max ||
      readFor.slug !== def.slug ||
      readFor.edit !== edit)
  ) {
    setReadFor({ byId, max: def.max, slug: def.slug, edit })
    const claims = readClaims()
    const index = edit ?? NaN
    const claim = Number.isInteger(index) ? claims[index] : undefined
    if (claim && claim.slug === def.slug) {
      const own = toItems(claim)
        .filter((i) => byId.has(i.product))
        .slice(0, def.max)
      setEditing({ index, items: own, gift: claim.gift ?? null })
      setPicked(own)
      setGift(offer ? (claim.gift ?? null) : null)
    } else {
      const k = claims.findIndex((c) => c.slug === def.slug)
      setExisting(k >= 0 ? k : null)
      try {
        const draft = JSON.parse(sessionStorage.getItem(DRAFT(def.slug)) ?? '[]') as unknown
        // Units in stock now (an older draft is a list of product ids)
        if (Array.isArray(draft))
          setPicked(
            draft
              .map((x) =>
                typeof x === 'number' ? { product: x, variant: null } : (x as BundleItem),
              )
              .filter((i) => {
                const p = i && byId.get(i.product)
                if (!p) return false
                if (!p.variants.length) return i.variant === null && p.inStock
                return p.variants.some((v) => v.id === i.variant && v.inStock)
              })
              .slice(0, def.max),
          )
        const g = offer
          ? (JSON.parse(
              sessionStorage.getItem(GIFT_DRAFT(def.slug)) ?? 'null',
            ) as BundleGift | null)
          : null
        if (g && typeof g === 'object')
          setGift({
            wrap: offer?.wraps.some((w) => w.id === g.wrap && w.inStock) ? g.wrap : null,
            card: typeof g.card === 'string' ? g.card : '',
          })
      } catch {
        // no draft
      }
    }
  }
  const unchanged =
    !!editing &&
    editing.items.length === picked.length &&
    !minus(editing.items, picked).length &&
    sameGift(editing.gift, gift)
  const wrap = gift?.wrap ? (offer?.wraps.find((w) => w.id === gift.wrap) ?? null) : null

  const chosen: Unit[] = picked.flatMap((i) => {
    const p = byId.get(i.product)
    if (!p) return []
    const v = i.variant ? (p.variants.find((x) => x.id === i.variant) ?? null) : null
    return [
      {
        ...i,
        p,
        v,
        price: v?.price ?? p.price,
        title: v ? `${p.title} · ${v.label}` : p.title,
        image: v?.image ?? p.image,
      },
    ]
  })
  const count = chosen.length
  // The variant each variant product's tile (and its quick look) offers: the one last put in the set, else the
  // buyer's pick, else the first in stock
  const [choice, setChoice] = useState<Record<number, number>>({})
  const variantFor = (p: BundleProduct) => {
    if (!p.variants.length) return null
    const last = [...picked].reverse().find((i) => i.product === p.id)?.variant
    return choice[p.id] ?? last ?? p.variants.find((v) => v.inStock)?.id ?? null
  }
  const lookVariant = look ? (look.variants.find((v) => v.id === variantFor(look)) ?? null) : null
  const unitsOf = (product: number, variant?: number | null) =>
    picked.filter((i) => i.product === product && (variant === undefined || i.variant === variant))
      .length
  const percent = bundlePercent(def.tiers, count)
  const next = nextTier(def.tiers, count)
  const sum = chosen.reduce((s, p) => s + p.price, 0)
  const discount = bundleDiscount(sum, percent)
  const first = def.tiers[0]
  const top = def.tiers[def.tiers.length - 1]
  // The full-set gift costs 1 ₴ in the cart (a 0 ₴ line can't go on a receipt): counted here too, so the totals match
  const giftPrice = def.gift && count >= top.count ? 100 : 0
  const total = sum - discount + (wrap?.price ?? 0) + giftPrice
  const full = count >= def.max

  const savePicks = (list: BundleItem[]) => {
    if (editing) return
    try {
      sessionStorage.setItem(DRAFT(def.slug), JSON.stringify(list))
    } catch {
      // storage off: the picks just don't survive leaving the page
    }
  }
  const change = (f: (p: BundleItem[]) => BundleItem[]) => {
    setState('idle')
    setPicked((p) => {
      const list = f(p)
      savePicks(list)
      return list
    })
  }
  // One more unit (that variant): while the set has room and the builder allows that many of it
  const addUnit = (product: number, variant: number | null) =>
    change((p) =>
      p.length >= def.max ||
      p.filter((i) => i.product === product && i.variant === variant).length >= repeat
        ? p
        : [...p, { product, variant }],
    )
  const removeAt = (index: number) => change((p) => p.filter((_, k) => k !== index))
  // The product's last added unit (the tile's «−» / «✓ У наборі»)
  const removeLast = (product: number) =>
    change((p) => {
      const k = p.map((i) => i.product).lastIndexOf(product)
      return k < 0 ? p : p.filter((_, n) => n !== k)
    })
  const saveGift = (g: BundleGift | null) => {
    setGift(g)
    setState('idle')
    if (editing) return
    try {
      sessionStorage.setItem(GIFT_DRAFT(def.slug), JSON.stringify(g))
    } catch {
      // storage off
    }
  }
  const startOver = () => {
    setPicked([])
    savePicks([])
    saveGift(null)
    setState('idle')
  }
  const claimOf = (): BundleClaim => ({
    slug: def.slug,
    products: picked.map((i) => i.product),
    ...(picked.some((i) => i.variant !== null) ? { variants: picked.map((i) => i.variant) } : {}),
    ...(gift
      ? { gift: { ...(wrap ? { wrap: wrap.id } : {}), ...(gift.card ? { card: gift.card } : {}) } }
      : {}),
  })

  const add = async () => {
    setState('busy')
    try {
      if (editing) {
        // Units taken out leave the cart (one unit of a fitting line each), new ones join it
        const gone = minus(editing.items, picked)
        const fresh = minus(picked, editing.items)
        // The packaging changed: the old one leaves the cart, the new one joins it
        const oldWrap = editing.gift?.wrap ?? null
        const newWrap = wrap?.id ?? null
        if (oldWrap && oldWrap !== newWrap) gone.push({ product: oldWrap, variant: null })
        if (newWrap && oldWrap !== newWrap) fresh.push({ product: newWrap, variant: null })
        const idOf = (v: unknown) =>
          v && typeof v === 'object' ? (v as { id: number }).id : (v as number | null | undefined)
        for (const g of gone) {
          const line = (cart?.items ?? [])
            .filter(
              (it) =>
                idOf(it.product) === g.product &&
                (g.variant === null || idOf(it.variant) === g.variant),
            )
            .sort((a, b) => (a.quantity ?? 0) - (b.quantity ?? 0))[0]
          if (line?.id) await decrementItem(line.id)
        }
        await addMany(
          fresh.map((i) => ({ product: i.product, ...(i.variant ? { variant: i.variant } : {}) })),
          (n) => setAdded(n),
        )
        const claim = claimOf()
        updateClaim(editing.index, claim)
        for (const i of fresh) track('cart', i.product)
        setEditing({ index: editing.index, items: picked, gift: claim.gift ?? null })
        setState('done')
        openCartDrawer()
        return
      }
      await addMany(
        [...picked, ...(wrap ? [{ product: wrap.id, variant: null }] : [])].map((i) => ({
          product: i.product,
          ...(i.variant ? { variant: i.variant } : {}),
        })),
        (n) => setAdded(n),
      )
      addClaim(claimOf())
      setExisting(readClaims().length - 1)
      for (const i of picked) track('cart', i.product)
      savePicks([])
      setState('done')
      setSheet(false)
      openCartDrawer()
    } catch {
      setState('idle')
    }
  }

  // A ready set: its products, each variant product with its first variant in stock (nothing sold out)
  const presetItems = (ids: number[]): BundleItem[] =>
    ids
      .flatMap((id): BundleItem[] => {
        const p = byId.get(id)
        if (!p?.inStock) return []
        if (!p.variants.length) return [{ product: id, variant: null }]
        const v = p.variants.find((x) => x.inStock)
        return v ? [{ product: id, variant: v.id }] : []
      })
      .slice(0, def.max)
  const isPicked = (list: BundleItem[]) =>
    list.length === picked.length && !minus(list, picked).length
  const topGift = def.gift ?? null
  const plusGift = (last: boolean) => (topGift && last ? ' + подарунок' : '')
  const hint = !count
    ? repeat > 1
      ? `Від ${first.count} ${items(first.count)} — −${first.percent}%`
      : `Від ${first.count} різних товарів — −${first.percent}%`
    : next
      ? `Ще ${next.count - count} ${items(next.count - count)} — і −${next.percent}%${plusGift(next.count === top.count)}`
      : `Максимальна знижка −${top.percent}%${plusGift(true)} ✓`

  const cta = editing
    ? state === 'done' && unchanged
      ? 'Зміни збережено ✓'
      : state === 'busy'
        ? 'Зберігаємо…'
        : count < first.count
          ? `Оберіть ще ${first.count - count}`
          : unchanged
            ? 'Без змін'
            : 'Зберегти зміни'
    : state === 'busy'
      ? `Додаємо ${Math.min(added + 1, count + (wrap ? 1 : 0))} з ${count + (wrap ? 1 : 0)}…`
      : count < first.count
        ? `Оберіть ще ${first.count - count}`
        : 'Додати набір у кошик'
  const ctaOff = count < first.count || state === 'busy' || (!!editing && unchanged)
  const done = state === 'done' && !editing

  const shown = tab === null ? products : products.filter((p) => p.categories.includes(tab))

  const summary = (
    <SetSummary
      chosen={chosen}
      count={count}
      cta={cta}
      ctaOff={ctaOff}
      def={def}
      discount={discount}
      done={done}
      editing={!!editing}
      existing={existing}
      gift={
        offer
          ? {
              on: !!gift,
              wrap,
              card: gift?.card ?? '',
              hasWraps: offer.wraps.length > 0,
              open: () => setGiftOpen(true),
            }
          : null
      }
      hint={hint}
      onAdd={add}
      onRemove={removeAt}
      repeat={repeat}
      onStartOver={startOver}
      percent={percent}
      state={state}
      sum={sum}
      total={total}
    />
  )

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
      <div className="flex min-w-0 flex-col gap-5">
        {editing && (
          <p className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-(--radius) border border-primary/40 bg-primary/5 px-4 py-3 text-sm text-heading">
            <span>
              <b>Ви змінюєте набір із кошика.</b> Додані товари підуть у кошик, прибрані — з нього.
            </span>
            <button
              className="font-medium text-primary hover:underline"
              onClick={openCartDrawer}
              type="button"
            >
              Повернутися в кошик
            </button>
          </p>
        )}
        {/* The rules first on phones (desktops see them in the panel beside) */}
        <div className="rounded-(--radius) border bg-card p-4 lg:hidden">
          <p className="mb-3 text-sm text-muted-foreground">
            Знижка росте з кожним новим товаром у наборі:
          </p>
          <TierLadder count={count} gift={!!topGift} tiers={def.tiers} />
          {topGift && <TopGiftLine count={count} gift={topGift} top={top.count} />}
        </div>
        {presets.length > 0 && (
          <section aria-label="Готові набори" className="grid gap-2.5">
            <h2 className="text-base font-semibold text-heading">Почати з готового</h2>
            <ul
              className={cn(
                '-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 scrollbar-none sm:mx-0 sm:grid sm:overflow-visible sm:px-0',
                presets.length >= 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2',
              )}
            >
              {presets.map((s) => {
                const list = presetItems(s.products)
                const on = list.length > 0 && isPicked(list)
                const sum = list.reduce((t, i) => {
                  const p = byId.get(i.product)
                  return t + (p?.variants.find((v) => v.id === i.variant)?.price ?? p?.price ?? 0)
                }, 0)
                const pct = bundlePercent(def.tiers, list.length)
                // The full-set gift's 1 ₴ too, so the card and the panel show the same sum
                const withGift = def.gift && list.length >= top.count ? 100 : 0
                return (
                  <li className="w-[min(78vw,280px)] shrink-0 snap-start sm:w-auto" key={s.title}>
                    <button
                      aria-pressed={on}
                      className={cn(
                        'grid h-full w-full gap-2 rounded-(--radius) border bg-card p-3 text-left transition-colors',
                        on ? 'border-primary ring-1 ring-primary' : 'hover:border-heading/40',
                      )}
                      onClick={() => change(() => list)}
                      type="button"
                    >
                      {/* Five equal slots in every card (photos line up across the row, up to 40 px); more than 5 → 4 + «+N» */}
                      <span className="grid min-w-0 grid-cols-[repeat(5,minmax(0,2.5rem))] gap-1">
                        {list.slice(0, list.length > 5 ? 4 : 5).map((i, k) => {
                          const p = byId.get(i.product)
                          const img = p?.variants.find((v) => v.id === i.variant)?.image ?? p?.image
                          return img ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              alt=""
                              className="aspect-square w-full max-w-10 rounded-[calc(var(--radius)*0.6)] bg-muted object-cover"
                              key={k}
                              src={sizedImage(img, 96)}
                            />
                          ) : (
                            <span
                              className="aspect-square w-full max-w-10 rounded-[calc(var(--radius)*0.6)] bg-muted"
                              key={k}
                            />
                          )
                        })}
                        {list.length > 5 && (
                          <span className="grid aspect-square w-full max-w-10 place-items-center rounded-[calc(var(--radius)*0.6)] bg-muted text-xs font-semibold text-heading tabular-nums">
                            +{list.length - 4}
                          </span>
                        )}
                      </span>
                      <b className="line-clamp-1 text-sm text-heading">{s.title}</b>
                      <span className="flex items-baseline justify-between gap-2 text-xs text-muted-foreground tabular-nums">
                        <span className="whitespace-nowrap">
                          {list.length} {items(list.length)}
                          {pct > 0 && <b className="ml-1 text-sale">−{pct}%</b>}
                          {withGift > 0 && (
                            <Gift
                              aria-label="і подарунок"
                              className="ml-1 inline size-3.5 align-[-2px] text-sale"
                            />
                          )}
                        </span>
                        <span
                          className={cn(
                            'font-medium whitespace-nowrap',
                            on ? 'text-primary' : 'text-heading',
                          )}
                        >
                          {on ? 'Обрано ✓' : formatUAH(sum - bundleDiscount(sum, pct) + withGift)}
                        </span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        )}
        {tabs.length > 0 && (
          <div
            className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none sm:mx-0 sm:flex-wrap sm:px-0"
            role="tablist"
            aria-label="Категорії"
          >
            {[
              { id: null, title: 'Усі', count: products.length } as {
                id: number | null
                title: string
                count: number
              },
              ...tabs,
            ].map((t) => (
              <button
                aria-selected={tab === t.id}
                className={cn(
                  'h-9 shrink-0 rounded-full border px-4 text-sm whitespace-nowrap transition-colors',
                  tab === t.id
                    ? 'border-heading bg-heading text-background'
                    : 'bg-card text-heading hover:border-heading/50',
                )}
                key={t.id ?? 'all'}
                onClick={() => setTab(t.id)}
                role="tab"
                type="button"
              >
                {t.title} <span className="opacity-60">{t.count}</span>
              </button>
            ))}
          </div>
        )}
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {shown.map((p) => (
            <ProductTile
              controls={{
                full,
                repeat,
                units: unitsOf(p.id),
                unitsOf: (v) => unitsOf(p.id, v),
                onAdd: (v) => addUnit(p.id, v),
                onRemove: () => removeLast(p.id),
                variant: variantFor(p),
                onVariant: (v) => setChoice((c) => ({ ...c, [p.id]: v })),
              }}
              key={p.id}
              onLook={() => setLook(p)}
              product={p}
            />
          ))}
        </ul>
      </div>

      {/* Desktops: the set beside the products, sticking under the header (--sticky-top from StickyHeader) */}
      <aside
        aria-label="Ваш набір"
        data-floating-avoid
        className="sticky top-(--sticky-top,24px) hidden rounded-[calc(var(--radius)*1.6)] border bg-card p-5 transition-[top] duration-300 lg:block"
      >
        {summary}
      </aside>

      {/* Phones and tablets: one compact bar; the full set opens as a sheet */}
      <div
        className="fixed inset-x-0 bottom-0 z-30 border-t bg-card px-[clamp(1rem,4vw,3rem)] pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-12px_30px_-18px_rgb(0_0_0/0.35)] lg:hidden"
        data-floating-bottom
      >
        {/* In line with the page (the same side padding as .container) */}
        <div>
          <p aria-live="polite" className="mb-2 truncate text-xs font-medium text-heading">
            {done ? 'Набір у кошику ✓' : hint}
          </p>
          <div className="flex items-center gap-3">
            <button
              aria-label="Показати набір"
              className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
              onClick={() => setSheet(true)}
              type="button"
            >
              <span className="flex shrink-0 -space-x-2 max-[379px]:-space-x-3.5">
                {Array.from({ length: def.max }, (_, i) => {
                  const p = chosen[i]
                  return p?.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      alt=""
                      className="size-8 rounded-full border-2 border-card bg-muted object-cover"
                      key={i}
                      src={sizedImage(p.image, 64)}
                    />
                  ) : (
                    <span
                      className={cn(
                        'size-8 rounded-full border-2',
                        p
                          ? 'border-card bg-primary'
                          : 'border-dashed border-muted-foreground/40 bg-card',
                      )}
                      key={i}
                    />
                  )
                })}
              </span>
              <span className="flex min-w-0 flex-col leading-tight">
                <span className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                  {count} з {def.max}
                  {percent > 0 && <b className="ml-1 text-sale">−{percent}%</b>}
                  {gift && (
                    <Gift
                      aria-label="Подарунок"
                      className="ml-1.5 inline size-3.5 align-[-2px] text-primary"
                    />
                  )}
                </span>
                <b className="text-base whitespace-nowrap text-heading tabular-nums">
                  {formatUAH(total)}
                </b>
              </span>
              <ChevronUp
                aria-hidden
                className="size-4 shrink-0 text-muted-foreground max-[379px]:hidden"
              />
            </button>
            {done ? (
              <button
                className="h-11 w-28 shrink-0 rounded-(--radius) border border-primary text-sm font-semibold text-primary"
                onClick={openCartDrawer}
                type="button"
              >
                До кошика
              </button>
            ) : (
              <button
                className="h-11 w-28 shrink-0 rounded-(--radius) bg-primary text-sm font-semibold text-primary-foreground transition-colors disabled:opacity-60 [@media(hover:hover)]:hover:bg-primary-hover [@media(hover:hover)]:disabled:hover:bg-primary"
                disabled={ctaOff}
                onClick={add}
                type="button"
              >
                {count < first.count
                  ? `Ще ${first.count - count}`
                  : editing
                    ? 'Зберегти'
                    : 'У кошик'}
              </button>
            )}
          </div>
        </div>
      </div>
      {/* Room for the phone bar so it never covers the last products */}
      <div aria-hidden className="h-44 lg:hidden" />

      <Sheet onOpenChange={setSheet} open={sheet}>
        <SheetContent
          className="max-h-[88dvh] overflow-y-auto rounded-t-[calc(var(--radius)*1.6)] px-4 pt-5 pb-[max(1rem,env(safe-area-inset-bottom))]"
          side="bottom"
        >
          <SheetTitle className="sr-only">Ваш набір</SheetTitle>
          <SheetDescription className="sr-only">
            Обрані товари, знижка й сума набору.
          </SheetDescription>
          <div className="mx-auto w-full max-w-xl">{summary}</div>
        </SheetContent>
      </Sheet>

      {offer && (
        <GiftDialog
          gift={gift}
          offer={offer}
          onOpenChange={setGiftOpen}
          onSave={(g) => {
            saveGift(g)
            setGiftOpen(false)
          }}
          open={giftOpen}
        />
      )}

      <Dialog onOpenChange={(o) => !o && setLook(null)} open={!!look}>
        <DialogContent className="max-w-[min(720px,calc(100%-2rem))] gap-0 overflow-hidden p-0 sm:grid sm:grid-cols-2">
          {look && (
            <>
              <div className="relative aspect-square bg-muted sm:aspect-auto sm:min-h-[340px]">
                {(lookVariant?.image ?? look.image) && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    alt=""
                    className="absolute inset-0 size-full object-cover"
                    src={sizedImage((lookVariant?.image ?? look.image)!, 640)}
                  />
                )}
              </div>
              <div className="flex flex-col gap-3 p-5 sm:p-6">
                <DialogTitle className="pr-6 font-heading text-xl leading-tight text-heading">
                  {look.title}
                </DialogTitle>
                <p className="text-lg font-semibold text-heading tabular-nums">
                  {formatUAH(lookVariant?.price ?? look.price)}
                </p>
                <DialogDescription className="line-clamp-6 text-sm leading-relaxed text-muted-foreground">
                  {look.text || 'Опис — на сторінці товару.'}
                </DialogDescription>
                <Link
                  className="text-sm font-medium text-primary hover:underline"
                  href={`/products/${look.slug}`}
                >
                  Детальніше про товар →
                </Link>
                <div className="mt-auto pt-2">
                  <TileControls
                    full={full}
                    onAdd={(v) => addUnit(look.id, v)}
                    onRemove={() => removeLast(look.id)}
                    product={look}
                    repeat={repeat}
                    onVariant={(v) => setChoice((c) => ({ ...c, [look.id]: v }))}
                    units={unitsOf(look.id)}
                    unitsOf={(v) => unitsOf(look.id, v)}
                    variant={variantFor(look)}
                  />
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

/** The tiers as chips: reached ones filled, the next one outlined, the rest quiet. */
function TierLadder({
  tiers,
  count,
  gift = false,
}: {
  tiers: BundleTier[]
  count: number
  gift?: boolean
}) {
  const next = nextTier(tiers, count)
  const last = tiers[tiers.length - 1]
  return (
    <ol
      className="grid gap-1.5"
      style={{ gridTemplateColumns: `repeat(${tiers.length}, minmax(0, 1fr))` }}
    >
      {tiers.map((t) => {
        const reached = count >= t.count
        const isNext = next?.count === t.count
        return (
          <li
            className={cn(
              'relative flex flex-col items-center rounded-(--radius) border px-1 py-1.5 text-center transition-colors',
              // Reached: filled; the next goal: a dashed outline (a solid one read as «chosen» with nothing picked)
              reached
                ? 'border-primary bg-primary text-primary-foreground'
                : isNext
                  ? 'border-dashed border-primary/70 bg-primary/5 text-heading'
                  : 'border-border bg-muted/60 text-muted-foreground',
            )}
            key={t.count}
          >
            <span className="text-[11px] leading-4 whitespace-nowrap opacity-90">
              {t.count} {items(t.count)}
            </span>
            <b className="text-base leading-6 tabular-nums">−{t.percent}%</b>
            {gift && t === last && (
              <span
                className="absolute -top-2 -right-1.5 grid size-5 place-items-center rounded-full bg-sale text-white shadow-sm"
                title="+ подарунок"
              >
                <Gift aria-label="і подарунок" className="size-3" />
              </span>
            )}
          </li>
        )
      })}
    </ol>
  )
}

/** «За N товарів — <gift> у подарунок»: the full-set gift under the ladder (✓ once reached; one line, no jump). */
function TopGiftLine({
  gift,
  count,
  top,
}: {
  gift: NonNullable<BundleDef['gift']>
  count: number
  top: number
}) {
  const got = count >= top
  return (
    <p className="mt-2.5 flex items-center gap-2.5 text-xs leading-4">
      {gift.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          alt=""
          className="size-9 shrink-0 rounded-[calc(var(--radius)*0.6)] bg-muted object-cover"
          src={sizedImage(gift.image, 96)}
        />
      ) : (
        <span className="grid size-9 shrink-0 place-items-center rounded-[calc(var(--radius)*0.6)] bg-muted">
          <Gift aria-hidden className="size-4 text-sale" />
        </span>
      )}
      <span className="grid min-w-0">
        <span
          className={cn('truncate', got ? 'font-medium text-primary' : 'text-muted-foreground')}
        >
          {got ? 'Подарунок ваш ✓' : `Подарунок за ${top} ${items(top)}:`}
        </span>
        <span className="truncate font-medium text-heading">{gift.title}</span>
      </span>
    </p>
  )
}

/** The set: slots, ladder, hint, sums and the button (the desktop panel and the phone sheet). */
function SetSummary(props: {
  def: BundleDef
  chosen: Unit[]
  count: number
  repeat: number
  percent: number
  sum: number
  discount: number
  total: number
  hint: string
  cta: string
  ctaOff: boolean
  state: 'idle' | 'busy' | 'done'
  done: boolean
  editing: boolean
  existing: number | null
  /** «Зробити подарунком» (null: the shop doesn't offer it). */
  gift: {
    on: boolean
    wrap: { title: string; price: number } | null
    card: string
    hasWraps: boolean
    open: () => void
  } | null
  onAdd: () => void
  onRemove: (index: number) => void
  onStartOver: () => void
}) {
  const {
    def,
    chosen,
    count,
    percent,
    sum,
    discount,
    total,
    hint,
    cta,
    ctaOff,
    state,
    done,
    editing,
    existing,
  } = props
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      {/* Room on the right in the phone sheet for its close button */}
      <div className="flex items-baseline justify-between gap-3 max-lg:pr-8">
        <h2 className="text-lg font-bold text-heading">
          {editing ? 'Змінюєте набір' : 'Ваш набір'}
        </h2>
        <span className="text-sm text-muted-foreground tabular-nums">
          {count} з {def.max}
        </span>
      </div>
      <ul
        className="grid gap-1.5"
        style={{ gridTemplateColumns: `repeat(${def.max}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: def.max }, (_, i) => {
          const p = chosen[i]
          return (
            <li className="aspect-square min-w-0" key={i}>
              {p ? (
                <button
                  aria-label={`Прибрати «${p.title}»`}
                  className="group relative block size-full overflow-hidden rounded-(--radius) bg-muted ring-1 ring-primary"
                  onClick={() => props.onRemove(i)}
                  title={p.title}
                  type="button"
                >
                  {p.image && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img alt="" className="size-full object-cover" src={sizedImage(p.image, 256)} />
                  )}
                  <span className="absolute top-1 right-1 grid size-5 place-items-center rounded-full bg-card/90 text-heading shadow-sm transition-colors group-hover:bg-sale group-hover:text-white">
                    <X className="size-3" />
                  </span>
                </button>
              ) : (
                <span
                  aria-hidden
                  className="grid size-full place-items-center rounded-(--radius) border-2 border-dashed border-muted-foreground/35 text-xs text-muted-foreground tabular-nums"
                >
                  {i + 1}
                </span>
              )}
            </li>
          )
        })}
      </ul>
      <div>
        <TierLadder count={count} gift={!!def.gift} tiers={def.tiers} />
        {def.gift && (
          <TopGiftLine count={count} gift={def.gift} top={def.tiers[def.tiers.length - 1].count} />
        )}
      </div>
      {/* The hint and one small line under it: the rule, or «у кошику — зібрати ще один / змінити» (same room) */}
      <div className="min-h-10 text-sm font-medium text-heading">
        <p aria-live="polite">{hint}</p>
        <p className="h-4 truncate text-xs leading-4 font-normal text-muted-foreground">
          {done ? (
            <>
              Набір у кошику ✓ ·{' '}
              <button
                className="font-medium text-primary hover:underline"
                onClick={props.onStartOver}
                type="button"
              >
                Зібрати ще один
              </button>
            </>
          ) : !editing && existing !== null ? (
            <>
              Такий набір уже в кошику ·{' '}
              <Link
                className="font-medium text-primary hover:underline"
                href={`/bundle/${def.slug}?edit=${existing}`}
              >
                змінити його
              </Link>
            </>
          ) : props.repeat > 1 ? (
            'Знижка на весь набір; рахуються всі штуки.'
          ) : (
            'Знижка на весь набір; рахуються різні товари.'
          )}
        </p>
      </div>
      <dl className="grid gap-1 border-t pt-3 text-sm tabular-nums">
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Товари</dt>
          <dd>{formatUAH(sum)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Знижка набору{percent ? ` −${percent}%` : ''}</dt>
          <dd className={discount ? 'font-semibold text-sale' : 'text-muted-foreground'}>
            {discount ? `−${formatUAH(discount)}` : '—'}
          </dd>
        </div>
        {/* Always there when the builder gives a gift, so reaching it moves nothing */}
        {def.gift && (
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Подарунок</dt>
            <dd
              className={
                count >= def.tiers[def.tiers.length - 1].count
                  ? 'text-heading'
                  : 'text-muted-foreground'
              }
            >
              {count >= def.tiers[def.tiers.length - 1].count ? `+${formatUAH(100)}` : '—'}
            </dd>
          </div>
        )}
        {/* Always there when packaging is offered, so choosing it moves nothing */}
        {props.gift?.hasWraps && (
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Пакування</dt>
            <dd className={props.gift.wrap ? 'text-heading' : 'text-muted-foreground'}>
              {props.gift.wrap ? `+${formatUAH(props.gift.wrap.price)}` : '—'}
            </dd>
          </div>
        )}
        <div className="mt-1 flex items-baseline justify-between">
          <dt className="font-semibold text-heading">Разом</dt>
          <dd className="text-xl font-bold text-heading">{formatUAH(total)}</dd>
        </div>
      </dl>
      {/* One h-12 button in every state, so the panel keeps its height */}
      {done ? (
        <button
          className="flex h-12 items-center justify-center gap-2 rounded-(--radius) border-2 border-primary font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
          onClick={openCartDrawer}
          type="button"
        >
          <Check className="size-5" /> До кошика
        </button>
      ) : (
        <button
          className="h-12 rounded-(--btn-radius) bg-primary px-4 font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-60 disabled:hover:bg-primary"
          disabled={ctaOff}
          onClick={props.onAdd}
          type="button"
        >
          {state === 'done' && editing ? 'Зміни збережено ✓' : cta}
        </button>
      )}
      {props.gift ? (
        <GiftRow {...props.gift} />
      ) : (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <Gift aria-hidden className="size-4 shrink-0" />
          Знижка вже в ціні кошика й замовлення.
        </p>
      )}
    </div>
  )
}

/** The gift row under the button: one height whether the set is a gift or not. */
function GiftRow({
  on,
  wrap,
  card,
  hasWraps,
  open,
}: NonNullable<Parameters<typeof SetSummary>[0]['gift']>) {
  const what = on
    ? [wrap?.title, card ? 'листівка' : ''].filter(Boolean).join(' + ') ||
      'без пакування й листівки'
    : hasWraps
      ? 'пакування й листівка'
      : 'листівка з побажанням'
  return (
    <button
      className={cn(
        'flex h-12 w-full min-w-0 items-center gap-3 rounded-(--radius) border px-3 text-left transition-colors',
        on
          ? 'border-primary/50 bg-primary/5 hover:bg-primary/10'
          : 'border-dashed border-muted-foreground/40 hover:border-primary hover:bg-primary/5',
      )}
      onClick={open}
      type="button"
    >
      <Gift aria-hidden className="size-5 shrink-0 text-primary" />
      <span className="flex min-w-0 flex-1 flex-col leading-tight">
        <span className="text-sm font-semibold text-heading">
          {on ? 'Це подарунок' : 'Зробити подарунком'}
        </span>
        <span className="truncate text-xs text-muted-foreground">{what}</span>
      </span>
      <span className="flex shrink-0 items-center gap-0.5 text-xs font-medium text-primary">
        {/* The word only in the phone sheet: the desktop panel needs the room for what was chosen */}
        <span className="lg:sr-only">{on ? 'Змінити' : 'Обрати'}</span>
        <ChevronRight aria-hidden className="size-3.5" />
      </span>
    </button>
  )
}

type Controls = {
  full: boolean
  repeat: number
  /** Units of this product in the set (any variant). */
  units: number
  /** Units of one variant (null: the product without variants). */
  unitsOf: (variant: number | null) => number
  onAdd: (variant: number | null) => void
  onRemove: () => void
  /** The variant offered (null: no variants) and its change. */
  variant: number | null
  onVariant: (variant: number) => void
}

function ProductTile({
  product: p,
  controls,
  onLook,
}: {
  product: BundleProduct
  controls: Controls
  onLook: () => void
}) {
  const on = controls.units > 0
  const v = p.variants.find((x) => x.id === controls.variant) ?? null
  const image = v?.image ?? p.image
  return (
    <li
      className={cn(
        'flex min-w-0 flex-col gap-2 rounded-[calc(var(--radius)*1.2)] border bg-card p-2.5 transition-colors',
        on && 'border-primary shadow-[inset_0_0_0_1px_var(--color-primary)]',
      )}
    >
      <button
        aria-label={`Швидкий перегляд: ${p.title}`}
        className="group relative block aspect-square overflow-hidden rounded-(--radius) bg-muted"
        onClick={onLook}
        type="button"
      >
        {image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            alt=""
            className={cn(
              'size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]',
              !p.inStock && 'opacity-50',
            )}
            loading="lazy"
            src={sizedImage(image, 640)}
          />
        )}
        {on && (
          <span className="absolute top-2 left-2 flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold text-primary-foreground">
            <Check className="size-3" /> У наборі{controls.units > 1 ? ` · ${controls.units}` : ''}
          </span>
        )}
        <span className="absolute right-2 bottom-2 rounded-full bg-card/90 px-2 py-0.5 text-[11px] font-medium text-heading opacity-0 shadow-sm transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
          Детальніше
        </span>
      </button>
      <span className="line-clamp-3 min-h-15 text-sm leading-5 font-medium text-heading">
        {p.title}
      </span>
      {/* The offered variant's price (variant products), else the product's */}
      <span className="text-sm font-semibold text-heading tabular-nums">
        {formatUAH(v?.price ?? p.price)}
      </span>
      <div className="mt-auto min-w-0">
        <TileControls product={p} {...controls} />
      </div>
    </li>
  )
}

/** The variant to add (a select, for products with variants) and the button: «+ У набір» / «✓ У наборі» when each
 *  product goes in once, a − N + stepper when the builder takes repeats or variants; greyed with the reason when it
 *  can't go in. One height in every state. */
function TileControls({
  product,
  full,
  repeat,
  units,
  unitsOf,
  onAdd,
  onRemove,
  variant,
  onVariant,
}: Controls & { product: BundleProduct }) {
  const chosen = product.variants.find((v) => v.id === variant) ?? null
  const inStock = product.variants.length ? !!chosen?.inStock : product.inStock
  const atLimit = unitsOf(product.variants.length ? variant : null) >= repeat
  const canAdd = inStock && !full && !atLimit
  const simple = repeat === 1 && !product.variants.length
  const reason = !inStock
    ? 'Немає в наявності'
    : full
      ? 'Набір заповнено'
      : atLimit
        ? repeat === 1
          ? 'Цей варіант уже в наборі'
          : `Не більше ${repeat} шт.`
        : ''

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2">
      {product.variants.length > 0 && (
        <select
          aria-label={`Варіант: ${product.title}`}
          className="h-9 w-full max-w-full min-w-0 truncate rounded-(--radius) border bg-card pr-1 pl-2 text-xs text-heading sm:text-sm"
          onChange={(e) => onVariant(Number(e.target.value))}
          value={variant ?? ''}
        >
          {product.variants.map((v) => (
            <option disabled={!v.inStock} key={v.id} value={v.id}>
              {/* The price is on the tile's price line (the closed select keeps room for the size) */}
              {v.label}
              {v.inStock ? '' : ' (немає)'}
            </option>
          ))}
        </select>
      )}
      {simple ? (
        <button
          aria-pressed={units > 0}
          className={cn(
            'flex h-10 w-full items-center justify-center gap-1.5 rounded-(--radius) text-sm font-semibold transition-colors',
            units > 0
              ? 'bg-primary text-primary-foreground [@media(hover:hover)]:hover:bg-primary-hover'
              : !canAdd
                ? 'cursor-not-allowed bg-muted text-muted-foreground'
                : 'border border-primary text-primary hover:bg-primary hover:text-primary-foreground',
          )}
          disabled={!units && !canAdd}
          onClick={() => (units > 0 ? onRemove() : onAdd(null))}
          type="button"
        >
          {units > 0 ? (
            <>
              <Check className="size-4" /> У наборі
            </>
          ) : (
            reason || (
              <>
                <Plus className="size-4" /> У набір
              </>
            )
          )}
        </button>
      ) : units > 0 ? (
        // − N +: «+» adds the chosen variant, «−» takes the last added unit of this product out
        <div className="flex h-10 items-center justify-between gap-1 rounded-(--radius) bg-primary text-primary-foreground">
          <button
            aria-label={`Прибрати одну: ${product.title}`}
            className="grid h-full w-9 shrink-0 place-items-center rounded-l-(--radius) hover:bg-primary-hover sm:w-10"
            onClick={onRemove}
            type="button"
          >
            <Minus className="size-4" />
          </button>
          {/* Phones: just «× 2» (the photo's badge says «У наборі») */}
          <span
            className="min-w-0 truncate text-sm font-semibold tabular-nums"
            title={reason || undefined}
          >
            <span className="sm:hidden">× {units}</span>
            <span className="max-sm:hidden">У наборі: {units}</span>
          </span>
          <button
            aria-label={`Додати ще: ${product.title}${chosen ? `, ${chosen.label}` : ''}`}
            className="grid h-full w-9 shrink-0 place-items-center rounded-r-(--radius) hover:bg-primary-hover disabled:opacity-40 disabled:hover:bg-transparent sm:w-10"
            disabled={!canAdd}
            onClick={() => onAdd(product.variants.length ? variant : null)}
            title={reason || undefined}
            type="button"
          >
            <Plus className="size-4" />
          </button>
        </div>
      ) : (
        <button
          className={cn(
            'flex h-10 w-full items-center justify-center gap-1.5 rounded-(--radius) text-sm font-semibold transition-colors',
            canAdd
              ? 'border border-primary text-primary hover:bg-primary hover:text-primary-foreground'
              : 'cursor-not-allowed bg-muted text-muted-foreground',
          )}
          disabled={!canAdd}
          onClick={() => onAdd(product.variants.length ? variant : null)}
          type="button"
        >
          {reason || (
            <>
              <Plus className="size-4" /> У набір
            </>
          )}
        </button>
      )}
    </div>
  )
}
