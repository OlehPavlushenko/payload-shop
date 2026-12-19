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
// Parts: useBundleBuilder (state and actions), SetSummary (the panel), ProductTile, PresetList, bundleView (shapes).
'use client'

import { ChevronUp, Gift } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

import { openCartDrawer } from '@/components/Cart/cartDrawer'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import type { BundleDef } from '@/lib/bundles'
import type { GiftOffer } from '@/lib/bundles.server'

import { GiftDialog } from './GiftDialog'
import { formatUAH } from '@/lib/currency'
import { cn } from '@/utilities/cn'
import { sizedImage } from '@/utilities/sizedImage'

import { ProductTile, TileControls } from './ProductTile'
import { SetSummary, TierLadder, TopGiftLine } from './SetSummary'
import { type BundlePresetView, type BundleProduct, type BundleTab } from './bundleView'
import { PresetList } from './PresetList'
import { useBundleBuilder } from './useBundleBuilder'

export type { BundlePresetView, BundleProduct, BundleTab, BundleVariant } from './bundleView'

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
  const {
    add,
    addUnit,
    byId,
    change,
    chosen,
    count,
    cta,
    ctaOff,
    discount,
    done,
    editing,
    existing,
    first,
    full,
    gift,
    giftOpen,
    setGiftOpen,
    hint,
    isPicked,
    look,
    setLook,
    lookVariant,
    percent,
    presetItems,
    removeAt,
    removeLast,
    repeat,
    saveGift,
    setChoice,
    sheet,
    setSheet,
    tab,
    setTab,
    shown,
    startOver,
    state,
    sum,
    top,
    topGift,
    total,
    unitsOf,
    variantFor,
    wrap,
  } = useBundleBuilder({ def, products, edit, offer })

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
          <p className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-lg border border-primary/40 bg-primary/5 px-4 py-3 text-sm text-heading">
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
        <div className="rounded-lg border bg-card p-4 lg:hidden">
          <p className="mb-3 text-sm text-muted-foreground">
            Знижка росте з кожним новим товаром у наборі:
          </p>
          <TierLadder count={count} gift={!!topGift} tiers={def.tiers} />
          {topGift && <TopGiftLine count={count} gift={topGift} top={top.count} />}
        </div>
        {presets.length > 0 && (
          <PresetList
            byId={byId}
            def={def}
            isPicked={isPicked}
            onPick={(list) => change(() => list)}
            presetItems={presetItems}
            presets={presets}
          />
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
        // The whole panel: its «—» figures reach the right edge under the chat button (1280 × 800)
        data-floating-avoid="box"
        className="sticky top-(--sticky-top,24px) hidden rounded-[calc(var(--radius)*1.6)] border bg-card p-5 transition-[top] duration-300 lg:block [@media(max-height:900px)]:p-4 [@media(max-height:900px)]:[&>div]:gap-3"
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
                className="h-11 w-28 shrink-0 rounded-lg border border-primary text-sm font-semibold text-primary"
                onClick={openCartDrawer}
                type="button"
              >
                До кошика
              </button>
            ) : (
              <button
                className="h-11 w-28 shrink-0 rounded-lg bg-primary text-sm font-semibold text-primary-foreground transition-colors disabled:opacity-60 [@media(hover:hover)]:hover:bg-primary-hover [@media(hover:hover)]:disabled:hover:bg-primary"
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
          className="max-h-[88dvh] overflow-y-auto rounded-t-[calc(var(--radius)*1.6)] px-4 pt-5 pb-[max(1rem,env(safe-area-inset-bottom))] sm:mx-auto sm:max-w-xl"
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
