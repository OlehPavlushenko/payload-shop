// «Збери свій набір» builder (client, /bundle/<slug>): the allowed products as tiles to tap in or out of the set,
// and a panel with the slots (thumbnails of the chosen ones), «ще 1 товар — і −15%» with a progress bar over the
// tiers, the total crossed out and after the discount, and «Додати набір у кошик» — the products go into the cart
// (Cart/useAddMany) and the set is remembered as a claim (lib/bundles), so the cart and the order count its
// discount. The panel sticks to the bottom on phones and to the side on desktops; its height never changes.
// Edit mode (?edit=<claim index>, from the cart's «Змінити» / «Доповнити»): the set opens with its products picked
// and «Зберегти зміни» changes that set — new products go into the cart, removed ones leave it (one unit each) —
// instead of adding a second set. Without it, a set already in the cart is offered for editing above the button.
'use client'

import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { Check, Plus, X } from 'lucide-react'
import Link from 'next/link'
import React, { useMemo, useState } from 'react'

import { openCartDrawer } from '@/components/Cart/cartDrawer'
import { useAddMany } from '@/components/Cart/useAddMany'
import { track } from '@/lib/analytics'
import { addClaim, bundlePercent, nextTier, readClaims, updateClaim, type BundleDef } from '@/lib/bundles'
import { formatUAH } from '@/lib/currency'
import { cn } from '@/utilities/cn'
import { useMounted } from '@/utilities/useBrowser'

export type BundleProduct = { id: number; title: string; slug: string; image: string | null; price: number; rating: number }

export function BundleBuilder({ def, products, edit }: { def: BundleDef; products: BundleProduct[]; edit?: number | null }) {
  const [picked, setPicked] = useState<number[]>([])
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle')
  const [added, setAdded] = useState(0)
  const addMany = useAddMany()
  const { cart, decrementItem } = useCart()
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products])
  // The set being edited (its index in the stored claims and its products then), or a set of this builder in the cart
  const [editing, setEditing] = useState<{ index: number; products: number[] } | null>(null)
  const [existing, setExisting] = useState<number | null>(null)
  // Once in the browser (the claims live in localStorage), and again if the builder changes: read the stored sets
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
      setEditing({ index, products: own })
      setPicked(own)
    } else {
      const k = claims.findIndex((c) => c.slug === def.slug)
      setExisting(k >= 0 ? k : null)
    }
  }
  const unchanged =
    !!editing && editing.products.length === picked.length && editing.products.every((id) => picked.includes(id))

  const chosen = picked.map((id) => byId.get(id)!).filter(Boolean)
  const count = chosen.length
  const percent = bundlePercent(def.tiers, count)
  const next = nextTier(def.tiers, count)
  const sum = chosen.reduce((s, p) => s + p.price, 0)
  const total = sum - Math.round((sum * percent) / 100)
  const first = def.tiers[0]
  const full = count >= def.max
  const top = def.tiers[def.tiers.length - 1]

  const toggle = (id: number) => {
    setState('idle')
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= def.max ? p : [...p, id]))
  }

  const add = async () => {
    setState('busy')
    try {
      if (editing) {
        const gone = editing.products.filter((id) => !picked.includes(id))
        const fresh = picked.filter((id) => !editing.products.includes(id))
        // A removed product leaves the cart one unit (its cheapest line, as the set counted it)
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
        updateClaim(editing.index, { slug: def.slug, products: picked })
        for (const id of fresh) track('cart', id)
        setEditing({ index: editing.index, products: picked })
        setState('done')
        openCartDrawer()
        return
      }
      await addMany(
        picked.map((product) => ({ product })),
        (n) => setAdded(n),
      )
      addClaim({ slug: def.slug, products: picked })
      for (const id of picked) track('cart', id)
      setState('done')
      openCartDrawer()
    } catch {
      setState('idle')
    }
  }

  const hint = !count
    ? `Оберіть ${first.count} товари — і отримайте −${first.percent}%`
    : next
      ? `Ще ${next.count - count} ${next.count - count === 1 ? 'товар' : 'товари'} — і −${next.percent}%`
      : `Максимальна знижка −${top.percent}%`
  const progress = Math.min(100, (count / top.count) * 100)

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
        {products.map((p) => {
          const on = picked.includes(p.id)
          const off = !on && full
          return (
            <li key={p.id}>
              <button
                aria-pressed={on}
                className={cn(
                  'group relative grid w-full gap-2 rounded-[calc(var(--radius)*1.2)] border bg-card p-2.5 text-left transition-colors',
                  on ? 'border-primary shadow-[inset_0_0_0_1px_var(--color-primary)]' : 'hover:border-primary/60',
                  off && 'opacity-50',
                )}
                disabled={off}
                onClick={() => toggle(p.id)}
                type="button"
              >
                <span className="relative block aspect-square overflow-hidden rounded-[var(--radius)] bg-muted">
                  {p.image && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img alt="" className="size-full object-cover" loading="lazy" src={p.image} />
                  )}
                  <span
                    className={cn(
                      'absolute right-2 bottom-2 grid size-9 place-items-center rounded-full shadow transition-colors',
                      on ? 'bg-primary text-primary-foreground' : 'bg-card text-heading group-hover:bg-primary group-hover:text-primary-foreground',
                    )}
                  >
                    {on ? <Check className="size-4" /> : <Plus className="size-4" />}
                  </span>
                </span>
                <span className="line-clamp-2 min-h-10 text-sm font-medium text-heading">{p.title}</span>
                <span className="text-sm font-semibold text-heading tabular-nums">{formatUAH(p.price)}</span>
              </button>
            </li>
          )
        })}
      </ul>

      {/* The set: on phones a bar at the bottom of the screen, on desktops a panel beside the products that sticks
          under the header (--sticky-top from StickyHeader), below it in stacking so it never covers the header */}
      <aside
        data-floating-bottom
        aria-label="Ваш набір"
        className="fixed inset-x-0 bottom-0 z-30 border-t bg-card px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-12px_30px_-18px_rgb(0_0_0/0.35)] lg:sticky lg:top-[var(--sticky-top,24px)] lg:z-auto lg:transition-[top] lg:duration-300 lg:rounded-[calc(var(--radius)*1.6)] lg:border lg:p-5 lg:shadow-none"
      >
        <div className="grid gap-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-heading">{editing ? 'Змінюєте набір' : 'Ваш набір'}</h2>
            <span className="text-sm text-muted-foreground tabular-nums">
              {count} / {def.max}
            </span>
          </div>
          <ul className="flex gap-1.5">
            {Array.from({ length: def.max }, (_, i) => {
              const p = chosen[i]
              return (
                <li className="aspect-square min-w-0 flex-1" key={i}>
                  {p ? (
                    <button aria-label={`Прибрати «${p.title}»`} className="group relative block size-full overflow-hidden rounded-[var(--radius)] bg-muted" onClick={() => toggle(p.id)} type="button">
                      {p.image && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img alt="" className="size-full object-cover" src={p.image} />
                      )}
                      <span className="absolute inset-0 hidden place-items-center bg-black/40 text-white group-hover:grid">
                        <X className="size-4" />
                      </span>
                    </button>
                  ) : (
                    <span aria-hidden className="block size-full rounded-[var(--radius)] border-2 border-dashed border-border" />
                  )}
                </li>
              )
            })}
          </ul>
          <div>
            <p aria-live="polite" className="mb-1.5 text-sm font-medium text-heading">
              {hint}
            </p>
            <div aria-hidden className="relative h-2 rounded-full bg-muted">
              <span className="absolute inset-y-0 left-0 rounded-full bg-primary transition-[width] duration-300" style={{ width: `${progress}%` }} />
              {def.tiers.map((t) => (
                <span className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-heading" key={t.count} style={{ left: `${(t.count / top.count) * 100}%` }} />
              ))}
            </div>
          </div>
          <div className="flex items-baseline justify-between gap-3 tabular-nums">
            <span className="text-sm text-muted-foreground">{percent ? `Знижка −${percent}%` : 'Разом'}</span>
            <span className="flex items-baseline gap-2">
              {percent > 0 && <s className="text-sm text-muted-foreground">{formatUAH(sum)}</s>}
              <b className={cn('text-xl', percent > 0 ? 'text-sale' : 'text-heading')}>{formatUAH(total)}</b>
            </span>
          </div>
          {/* One line reserved: «вже в кошику — змінити» or what the edit mode does (no jump when it appears) */}
          <p className="-mb-1 h-5 truncate text-xs text-muted-foreground">
            {editing ? (
              'Додані — у кошик, прибрані — з кошика'
            ) : existing !== null && state !== 'done' ? (
              <>
                Такий набір уже в кошику ·{' '}
                <Link className="font-medium text-primary hover:underline" href={`/bundle/${def.slug}?edit=${existing}`}>
                  змінити його
                </Link>
              </>
            ) : null}
          </p>
          <button
            className="h-12 rounded-[var(--radius)] bg-primary px-4 font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-60"
            disabled={count < first.count || state === 'busy' || (unchanged && state !== 'done')}
            onClick={add}
            type="button"
          >
            {editing
              ? state === 'done' && unchanged
                ? 'Зміни збережено ✓'
                : state === 'busy'
                  ? 'Зберігаємо…'
                  : count < first.count
                    ? `Оберіть ще ${first.count - count}`
                    : unchanged
                      ? 'Без змін'
                      : 'Зберегти зміни'
              : state === 'done'
                ? 'Набір у кошику ✓'
                : state === 'busy'
                  ? `Додаємо ${added + 1} з ${count}…`
                  : count < first.count
                    ? `Оберіть ще ${first.count - count}`
                    : 'Додати набір у кошик'}
          </button>
        </div>
      </aside>
      {/* Room for the phone bar so it never covers the last products */}
      <div aria-hidden className="h-64 lg:hidden" />
    </div>
  )
}
