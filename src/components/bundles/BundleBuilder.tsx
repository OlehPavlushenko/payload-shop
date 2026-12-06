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
'use client'

import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { Check, ChevronRight, ChevronUp, Gift, Plus, X } from 'lucide-react'
import Link from 'next/link'
import React, { useMemo, useState } from 'react'

import { openCartDrawer } from '@/components/Cart/cartDrawer'
import { useAddMany } from '@/components/Cart/useAddMany'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { track } from '@/lib/analytics'
import { addClaim, bundleDiscount, bundlePercent, nextTier, readClaims, updateClaim, type BundleClaim, type BundleDef, type BundleGift, type BundleTier } from '@/lib/bundles'
import type { GiftOffer } from '@/lib/bundles.server'

import { GiftDialog } from './GiftDialog'
import { formatUAH } from '@/lib/currency'
import { cn } from '@/utilities/cn'
import { useMounted } from '@/utilities/useBrowser'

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
}
export type BundleTab = { id: number; title: string; count: number }

const DRAFT = (slug: string) => `bh-bundle-draft-${slug}`
const GIFT_DRAFT = (slug: string) => `bh-bundle-gift-${slug}`
const sameGift = (a: BundleGift | null, b: BundleGift | null) => (a?.wrap ?? null) === (b?.wrap ?? null) && (a?.card ?? '') === (b?.card ?? '') && !!a === !!b
const items = (n: number) => (n === 1 ? 'товар' : n >= 2 && n <= 4 ? 'товари' : 'товарів')

export function BundleBuilder({
  def,
  products,
  edit,
  tabs = [],
  gift: offer = null,
}: {
  def: BundleDef
  products: BundleProduct[]
  edit?: number | null
  tabs?: BundleTab[]
  gift?: GiftOffer | null
}) {
  const [picked, setPicked] = useState<number[]>([])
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
  const [editing, setEditing] = useState<{ index: number; products: number[]; gift: BundleGift | null } | null>(null)
  const [existing, setExisting] = useState<number | null>(null)
  // Once in the browser (claims and the draft live in browser storage), and again if the builder changes: read them
  // (adjusted while rendering, not in an effect)
  const mounted = useMounted()
  const [readFor, setReadFor] = useState<{ byId: Map<number, BundleProduct>; max: number; slug: string; edit?: number | null } | null>(null)
  if (mounted && (!readFor || readFor.byId !== byId || readFor.max !== def.max || readFor.slug !== def.slug || readFor.edit !== edit)) {
    setReadFor({ byId, max: def.max, slug: def.slug, edit })
    const claims = readClaims()
    const index = edit ?? NaN
    const claim = Number.isInteger(index) ? claims[index] : undefined
    if (claim && claim.slug === def.slug) {
      const own = claim.products.filter((id) => byId.has(id)).slice(0, def.max)
      setEditing({ index, products: own, gift: claim.gift ?? null })
      setPicked(own)
      setGift(offer ? (claim.gift ?? null) : null)
    } else {
      const k = claims.findIndex((c) => c.slug === def.slug)
      setExisting(k >= 0 ? k : null)
      try {
        const draft = JSON.parse(sessionStorage.getItem(DRAFT(def.slug)) ?? '[]') as unknown
        if (Array.isArray(draft)) setPicked(draft.filter((id): id is number => typeof id === 'number' && !!byId.get(id)?.inStock).slice(0, def.max))
        const g = offer ? (JSON.parse(sessionStorage.getItem(GIFT_DRAFT(def.slug)) ?? 'null') as BundleGift | null) : null
        if (g && typeof g === 'object') setGift({ wrap: offer?.wraps.some((w) => w.id === g.wrap && w.inStock) ? g.wrap : null, card: typeof g.card === 'string' ? g.card : '' })
      } catch {
        // no draft
      }
    }
  }
  const unchanged =
    !!editing && editing.products.length === picked.length && editing.products.every((id) => picked.includes(id)) && sameGift(editing.gift, gift)
  const wrap = gift?.wrap ? (offer?.wraps.find((w) => w.id === gift.wrap) ?? null) : null

  const chosen = picked.map((id) => byId.get(id)!).filter(Boolean)
  const count = chosen.length
  const percent = bundlePercent(def.tiers, count)
  const next = nextTier(def.tiers, count)
  const sum = chosen.reduce((s, p) => s + p.price, 0)
  const discount = bundleDiscount(sum, percent)
  const total = sum - discount + (wrap?.price ?? 0)
  const first = def.tiers[0]
  const top = def.tiers[def.tiers.length - 1]
  const full = count >= def.max

  const savePicks = (list: number[]) => {
    if (editing) return
    try {
      sessionStorage.setItem(DRAFT(def.slug), JSON.stringify(list))
    } catch {
      // storage off: the picks just don't survive leaving the page
    }
  }
  const toggle = (id: number) => {
    setState('idle')
    setPicked((p) => {
      const list = p.includes(id) ? p.filter((x) => x !== id) : p.length >= def.max ? p : [...p, id]
      savePicks(list)
      return list
    })
  }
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
  const claimOf = (): BundleClaim => ({ slug: def.slug, products: picked, ...(gift ? { gift: { ...(wrap ? { wrap: wrap.id } : {}), ...(gift.card ? { card: gift.card } : {}) } } : {}) })

  const add = async () => {
    setState('busy')
    try {
      if (editing) {
        const gone = editing.products.filter((id) => !picked.includes(id))
        const fresh = picked.filter((id) => !editing.products.includes(id))
        // A removed product leaves the cart one unit (its cheapest line, as the set counted it)
        // The packaging changed: the old one leaves the cart, the new one joins it
        const oldWrap = editing.gift?.wrap ?? null
        const newWrap = wrap?.id ?? null
        if (oldWrap && oldWrap !== newWrap) gone.push(oldWrap)
        if (newWrap && oldWrap !== newWrap) fresh.push(newWrap)
        for (const id of gone) {
          const line = (cart?.items ?? [])
            .filter((it) => (typeof it.product === 'object' ? it.product?.id : it.product) === id)
            .sort((a, b) => (a.quantity ?? 0) - (b.quantity ?? 0))[0]
          if (line?.id) await decrementItem(line.id)
        }
        await addMany(
          fresh.map((product) => ({ product })),
          (n) => setAdded(n),
        )
        const claim = claimOf()
        updateClaim(editing.index, claim)
        for (const id of fresh) track('cart', id)
        setEditing({ index: editing.index, products: picked, gift: claim.gift ?? null })
        setState('done')
        openCartDrawer()
        return
      }
      await addMany(
        [...picked, ...(wrap ? [wrap.id] : [])].map((product) => ({ product })),
        (n) => setAdded(n),
      )
      addClaim(claimOf())
      setExisting(readClaims().length - 1)
      for (const id of picked) track('cart', id)
      savePicks([])
      setState('done')
      setSheet(false)
      openCartDrawer()
    } catch {
      setState('idle')
    }
  }

  const hint = !count
    ? `Від ${first.count} різних товарів — −${first.percent}%`
    : next
      ? `Ще ${next.count - count} ${items(next.count - count)} — і −${next.percent}%`
      : `Максимальна знижка −${top.percent}% ✓`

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
      gift={offer ? { on: !!gift, wrap, card: gift?.card ?? '', hasWraps: offer.wraps.length > 0, open: () => setGiftOpen(true) } : null}
      hint={hint}
      onAdd={add}
      onRemove={toggle}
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
          <p className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-[var(--radius)] border border-primary/40 bg-primary/5 px-4 py-3 text-sm text-heading">
            <span>
              <b>Ви змінюєте набір із кошика.</b> Додані товари підуть у кошик, прибрані — з нього.
            </span>
            <button className="font-medium text-primary hover:underline" onClick={openCartDrawer} type="button">
              Повернутися в кошик
            </button>
          </p>
        )}
        {/* The rules first on phones (desktops see them in the panel beside) */}
        <div className="rounded-[var(--radius)] border bg-card p-4 lg:hidden">
          <p className="mb-3 text-sm text-muted-foreground">Знижка росте з кожним новим товаром у наборі:</p>
          <TierLadder count={count} tiers={def.tiers} />
        </div>
        {tabs.length > 0 && (
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0" role="tablist" aria-label="Категорії">
            {[{ id: null, title: 'Усі', count: products.length } as { id: number | null; title: string; count: number }, ...tabs].map((t) => (
              <button
                aria-selected={tab === t.id}
                className={cn(
                  'h-9 shrink-0 rounded-full border px-4 text-sm whitespace-nowrap transition-colors',
                  tab === t.id ? 'border-heading bg-heading text-background' : 'bg-card text-heading hover:border-heading/50',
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
            <ProductTile full={full} key={p.id} on={picked.includes(p.id)} onLook={() => setLook(p)} onToggle={() => toggle(p.id)} product={p} />
          ))}
        </ul>
      </div>

      {/* Desktops: the set beside the products, sticking under the header (--sticky-top from StickyHeader) */}
      <aside aria-label="Ваш набір" data-floating-avoid className="sticky top-[var(--sticky-top,24px)] hidden rounded-[calc(var(--radius)*1.6)] border bg-card p-5 transition-[top] duration-300 lg:block">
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
          <button aria-label="Показати набір" className="flex min-w-0 flex-1 items-center gap-2.5 text-left" onClick={() => setSheet(true)} type="button">
            <span className="flex shrink-0 -space-x-2 max-[379px]:-space-x-3.5">
              {Array.from({ length: def.max }, (_, i) => {
                const p = chosen[i]
                return p?.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img alt="" className="size-8 rounded-full border-2 border-card bg-muted object-cover" key={i} src={p.image} />
                ) : (
                  <span className={cn('size-8 rounded-full border-2', p ? 'border-card bg-primary' : 'border-dashed border-muted-foreground/40 bg-card')} key={i} />
                )
              })}
            </span>
            <span className="flex min-w-0 flex-col leading-tight">
              <span className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                {count} з {def.max}
                {percent > 0 && <b className="ml-1 text-sale">−{percent}%</b>}
                {gift && <Gift aria-label="Подарунок" className="ml-1.5 inline size-3.5 align-[-2px] text-primary" />}
              </span>
              <b className="text-base whitespace-nowrap text-heading tabular-nums">{formatUAH(total)}</b>
            </span>
            <ChevronUp aria-hidden className="size-4 shrink-0 text-muted-foreground max-[379px]:hidden" />
          </button>
          {done ? (
            <button className="h-11 w-28 shrink-0 rounded-[var(--radius)] border border-primary text-sm font-semibold text-primary" onClick={openCartDrawer} type="button">
              До кошика
            </button>
          ) : (
            <button
              className="h-11 w-28 shrink-0 rounded-[var(--radius)] bg-primary text-sm font-semibold text-primary-foreground transition-colors disabled:opacity-60 [@media(hover:hover)]:hover:bg-primary-hover [@media(hover:hover)]:disabled:hover:bg-primary"
              disabled={ctaOff}
              onClick={add}
              type="button"
            >
              {count < first.count ? `Ще ${first.count - count}` : editing ? 'Зберегти' : 'У кошик'}
            </button>
          )}
        </div>
        </div>
      </div>
      {/* Room for the phone bar so it never covers the last products */}
      <div aria-hidden className="h-44 lg:hidden" />

      <Sheet onOpenChange={setSheet} open={sheet}>
        <SheetContent className="max-h-[88dvh] overflow-y-auto rounded-t-[calc(var(--radius)*1.6)] px-4 pt-5 pb-[max(1rem,env(safe-area-inset-bottom))]" side="bottom">
          <SheetTitle className="sr-only">Ваш набір</SheetTitle>
          <SheetDescription className="sr-only">Обрані товари, знижка й сума набору.</SheetDescription>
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
                {look.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img alt="" className="absolute inset-0 size-full object-cover" src={look.image} />
                )}
              </div>
              <div className="flex flex-col gap-3 p-5 sm:p-6">
                <DialogTitle className="pr-6 font-heading text-xl leading-tight text-heading">{look.title}</DialogTitle>
                <p className="text-lg font-semibold text-heading tabular-nums">{formatUAH(look.price)}</p>
                <DialogDescription className="line-clamp-6 text-sm leading-relaxed text-muted-foreground">{look.text || 'Опис — на сторінці товару.'}</DialogDescription>
                <Link className="text-sm font-medium text-primary hover:underline" href={`/products/${look.slug}`}>
                  Детальніше про товар →
                </Link>
                <div className="mt-auto pt-2">
                  <TileButton full={full} on={picked.includes(look.id)} onToggle={() => toggle(look.id)} product={look} />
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
function TierLadder({ tiers, count }: { tiers: BundleTier[]; count: number }) {
  const next = nextTier(tiers, count)
  return (
    <ol className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${tiers.length}, minmax(0, 1fr))` }}>
      {tiers.map((t) => {
        const reached = count >= t.count
        const isNext = next?.count === t.count
        return (
          <li
            className={cn(
              'flex flex-col items-center rounded-[var(--radius)] border px-1 py-1.5 text-center transition-colors',
              reached ? 'border-primary bg-primary text-primary-foreground' : isNext ? 'border-primary text-heading' : 'border-border bg-muted/60 text-muted-foreground',
            )}
            key={t.count}
          >
            <span className="text-[11px] leading-4 whitespace-nowrap opacity-90">
              {t.count} {items(t.count)}
            </span>
            <b className="text-base leading-6 tabular-nums">−{t.percent}%</b>
          </li>
        )
      })}
    </ol>
  )
}

/** The set: slots, ladder, hint, sums and the button (the desktop panel and the phone sheet). */
function SetSummary(props: {
  def: BundleDef
  chosen: BundleProduct[]
  count: number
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
  gift: { on: boolean; wrap: { title: string; price: number } | null; card: string; hasWraps: boolean; open: () => void } | null
  onAdd: () => void
  onRemove: (id: number) => void
  onStartOver: () => void
}) {
  const { def, chosen, count, percent, sum, discount, total, hint, cta, ctaOff, state, done, editing, existing } = props
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      {/* Room on the right in the phone sheet for its close button */}
      <div className="flex items-baseline justify-between gap-3 max-lg:pr-8">
        <h2 className="text-lg font-bold text-heading">{editing ? 'Змінюєте набір' : 'Ваш набір'}</h2>
        <span className="text-sm text-muted-foreground tabular-nums">
          {count} з {def.max}
        </span>
      </div>
      <ul className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${def.max}, minmax(0, 1fr))` }}>
        {Array.from({ length: def.max }, (_, i) => {
          const p = chosen[i]
          return (
            <li className="aspect-square min-w-0" key={i}>
              {p ? (
                <button aria-label={`Прибрати «${p.title}»`} className="group relative block size-full overflow-hidden rounded-[var(--radius)] bg-muted ring-1 ring-primary" onClick={() => props.onRemove(p.id)} title={p.title} type="button">
                  {p.image && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img alt="" className="size-full object-cover" src={p.image} />
                  )}
                  <span className="absolute top-1 right-1 grid size-5 place-items-center rounded-full bg-card/90 text-heading shadow-sm transition-colors group-hover:bg-sale group-hover:text-white">
                    <X className="size-3" />
                  </span>
                </button>
              ) : (
                <span aria-hidden className="grid size-full place-items-center rounded-[var(--radius)] border-2 border-dashed border-muted-foreground/35 text-xs text-muted-foreground tabular-nums">
                  {i + 1}
                </span>
              )}
            </li>
          )
        })}
      </ul>
      <TierLadder count={count} tiers={def.tiers} />
      {/* The hint and one small line under it: the rule, or «у кошику — зібрати ще один / змінити» (same room) */}
      <div className="min-h-10 text-sm font-medium text-heading">
        <p aria-live="polite">{hint}</p>
        <p className="h-4 truncate text-xs leading-4 font-normal text-muted-foreground">
          {done ? (
            <>
              Набір у кошику ✓ ·{' '}
              <button className="font-medium text-primary hover:underline" onClick={props.onStartOver} type="button">
                Зібрати ще один
              </button>
            </>
          ) : !editing && existing !== null ? (
            <>
              Такий набір уже в кошику ·{' '}
              <Link className="font-medium text-primary hover:underline" href={`/bundle/${def.slug}?edit=${existing}`}>
                змінити його
              </Link>
            </>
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
          <dd className={discount ? 'font-semibold text-sale' : 'text-muted-foreground'}>{discount ? `−${formatUAH(discount)}` : '—'}</dd>
        </div>
        {/* Always there when packaging is offered, so choosing it moves nothing */}
        {props.gift?.hasWraps && (
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Пакування</dt>
            <dd className={props.gift.wrap ? 'text-heading' : 'text-muted-foreground'}>{props.gift.wrap ? `+${formatUAH(props.gift.wrap.price)}` : '—'}</dd>
          </div>
        )}
        <div className="mt-1 flex items-baseline justify-between">
          <dt className="font-semibold text-heading">Разом</dt>
          <dd className="text-xl font-bold text-heading">{formatUAH(total)}</dd>
        </div>
      </dl>
      {/* One h-12 button in every state, so the panel keeps its height */}
      {done ? (
        <button className="flex h-12 items-center justify-center gap-2 rounded-[var(--radius)] border-2 border-primary font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-foreground" onClick={openCartDrawer} type="button">
          <Check className="size-5" /> До кошика
        </button>
      ) : (
        <button
          className="h-12 rounded-[var(--radius)] bg-primary px-4 font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-60 disabled:hover:bg-primary"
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
function GiftRow({ on, wrap, card, hasWraps, open }: NonNullable<Parameters<typeof SetSummary>[0]['gift']>) {
  const what = on ? [wrap?.title, card ? 'листівка' : ''].filter(Boolean).join(' + ') || 'без пакування й листівки' : hasWraps ? 'пакування й листівка' : 'листівка з побажанням'
  return (
    <button
      className={cn(
        'flex h-12 w-full min-w-0 items-center gap-3 rounded-[var(--radius)] border px-3 text-left transition-colors',
        on ? 'border-primary/50 bg-primary/5 hover:bg-primary/10' : 'border-dashed border-muted-foreground/40 hover:border-primary hover:bg-primary/5',
      )}
      onClick={open}
      type="button"
    >
      <Gift aria-hidden className="size-5 shrink-0 text-primary" />
      <span className="flex min-w-0 flex-1 flex-col leading-tight">
        <span className="text-sm font-semibold text-heading">{on ? 'Це подарунок' : 'Зробити подарунком'}</span>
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

function ProductTile({ product: p, on, full, onToggle, onLook }: { product: BundleProduct; on: boolean; full: boolean; onToggle: () => void; onLook: () => void }) {
  return (
    <li className={cn('flex flex-col gap-2 rounded-[calc(var(--radius)*1.2)] border bg-card p-2.5 transition-colors', on && 'border-primary shadow-[inset_0_0_0_1px_var(--color-primary)]')}>
      <button aria-label={`Швидкий перегляд: ${p.title}`} className="group relative block aspect-square overflow-hidden rounded-[var(--radius)] bg-muted" onClick={onLook} type="button">
        {p.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img alt="" className={cn('size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]', !p.inStock && 'opacity-50')} loading="lazy" src={p.image} />
        )}
        {on && (
          <span className="absolute top-2 left-2 flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold text-primary-foreground">
            <Check className="size-3" /> У наборі
          </span>
        )}
        <span className="absolute right-2 bottom-2 rounded-full bg-card/90 px-2 py-0.5 text-[11px] font-medium text-heading opacity-0 shadow-sm transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
          Детальніше
        </span>
      </button>
      <span className="line-clamp-3 min-h-15 text-sm leading-5 font-medium text-heading">{p.title}</span>
      <span className="text-sm font-semibold text-heading tabular-nums">{formatUAH(p.price)}</span>
      <div className="mt-auto">
        <TileButton full={full} on={on} onToggle={onToggle} product={p} />
      </div>
    </li>
  )
}

/** In / out of the set; greyed with the reason when it can't go in. */
function TileButton({ product, on, full, onToggle }: { product: BundleProduct; on: boolean; full: boolean; onToggle: () => void }) {
  const blocked = !on && (!product.inStock || full)
  return (
    <button
      aria-pressed={on}
      className={cn(
        'flex h-10 w-full items-center justify-center gap-1.5 rounded-[var(--radius)] text-sm font-semibold transition-colors',
        on
          ? 'bg-primary text-primary-foreground [@media(hover:hover)]:hover:bg-primary-hover'
          : blocked
            ? 'cursor-not-allowed bg-muted text-muted-foreground'
            : 'border border-primary text-primary hover:bg-primary hover:text-primary-foreground',
      )}
      disabled={blocked}
      onClick={onToggle}
      type="button"
    >
      {on ? (
        <>
          <Check className="size-4" /> У наборі
        </>
      ) : !product.inStock ? (
        'Немає в наявності'
      ) : full ? (
        'Набір заповнено'
      ) : (
        <>
          <Plus className="size-4" /> У набір
        </>
      )}
    </button>
  )
}
