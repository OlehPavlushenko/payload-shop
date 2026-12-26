// The bundle builder's state and actions (components/bundles/BundleBuilder draws them): the picked units, the
// draft and the claim being edited read from browser storage once mounted, tiers / sums / the button's text, adding
// the set to the cart (or saving an edited one: removed units leave the cart, new ones join it), ready sets, gift.
// Uses the ecommerce cart, Cart/useAddMany, lib/bundles claims, lib/analytics track.
'use client'

import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { useMemo, useState } from 'react'

import { openCartDrawer } from '@/components/Cart/cartDrawer'
import { useAddMany } from '@/components/Cart/useAddMany'
import { track } from '@/lib/analytics'
import {
  addClaim,
  bundleDiscount,
  bundlePercent,
  givesDiscount,
  nextTier,
  readClaims,
  updateClaim,
  type BundleClaim,
  type BundleDef,
  type BundleGift,
  type BundleItem,
} from '@/lib/bundles'
import type { GiftOffer } from '@/lib/bundles.server'
import { useMounted } from '@/utilities/useBrowser'

import {
  DRAFT,
  GIFT_DRAFT,
  items,
  minus,
  sameGift,
  toItems,
  type BundleProduct,
  type Unit,
} from './bundleView'

export function useBundleBuilder({
  def,
  products,
  edit,
  offer,
}: {
  def: BundleDef
  products: BundleProduct[]
  edit?: number | null
  offer: GiftOffer | null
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
  const worth = chosen.filter((u) => !u.p.locked)
  // As the cart will count it: a builder counting the whole cart takes its percent off each unit (lib/discounts/positions)
  const discount = def.countCart
    ? worth.reduce((s, u) => s + bundleDiscount(u.price, percent), 0)
    : bundleDiscount(
        worth.reduce((s, u) => s + u.price, 0),
        percent,
      )
  const first = def.tiers[0]
  const top = def.tiers[def.tiers.length - 1]
  // The full-set gift costs 1 ₴ in the cart (a 0 ₴ line can't go on a receipt): counted here too, so the totals match
  const giftPrice = def.gift && count >= top.count ? 100 : 0
  const total = sum - discount + (wrap?.price ?? 0) + giftPrice
  const full = count >= def.max
  // Free delivery counts the whole cart: what is there, plus this set unless it is there already. While the set is
  // being added the cart grows product by product, so the number stands still (held)
  const [held, setHeld] = useState<number | null>(null)
  const priceOf = (i: BundleItem) => {
    const p = byId.get(i.product)
    return p?.variants.find((v) => v.id === i.variant)?.price ?? p?.price ?? 0
  }
  const wrapPrice = (id?: number | null) => offer?.wraps.find((w) => w.id === id)?.price ?? 0
  const mine = sum + (wrap?.price ?? 0)
  const inCart = editing
    ? editing.items.reduce((s, i) => s + priceOf(i), 0) + wrapPrice(editing.gift?.wrap)
    : state === 'done'
      ? mine
      : 0
  const towardsDelivery = held ?? Math.max(0, (cart?.subtotal ?? 0) - inCart) + mine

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
    setHeld(towardsDelivery)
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
    } finally {
      setHeld(null)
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
  const hint = !givesDiscount(def.tiers)
    ? count < first.count
      ? `Оберіть від ${first.count} ${repeat > 1 ? '' : 'різних '}товарів`
      : full
        ? 'Набір зібрано ✓'
        : 'Набір готовий — можна додати ще'
    : !count
      ? repeat > 1 || def.countCart
        ? `Від ${first.count} товарів — −${first.percent}%`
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

  return {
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
    towardsDelivery,
    unitsOf,
    variantFor,
    wrap,
  }
}
