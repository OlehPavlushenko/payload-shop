// The state of «Швидкий перегляд» (./QuickView): loads the product and its variants in stock from the REST API when
// the window opens, starts on the variant the card shows (the colour of the first photo, its cheapest size), keeps the
// chosen option per variant type (jumping to a combination in stock), the photo of the chosen colour, quantity, and
// «У кошик» (adds, closes, announces like the card's «+»). Uses the ecommerce plugin's useCart and ./quickViewKit.
'use client'

import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'

import { announceCartAdd } from '@/components/Cart/cartDrawer'
import { optionPhotos } from '@/components/product/variantPhotos'
import { tiersFor } from '@/lib/quantityBreaks'
import { toast } from '@/lib/toast'
import type { Category, Media, Variant } from '@/payload-types'
import { useShopVolume, useVariantDisplay } from '@/providers/ShopSettings'

import {
  type Group,
  type Loaded,
  type Opt,
  groupsOf,
  media,
  optionIds,
  optionLabel,
  optOf,
  plainText,
  SPEC_LATER,
  typeOf,
} from './quickViewKit'

export function useQuickView({
  productId,
  open,
  onClose,
}: {
  productId: number
  open: boolean
  onClose: () => void
}) {
  const titleId = useId()
  const [data, setData] = useState<Loaded | null>(null)
  // The chosen option per variant type
  const [chosen, setChosen] = useState<Record<number, number>>({})
  const track = useRef<HTMLDivElement>(null)
  const [slide, setSlide] = useState(0)
  const [qty, setQty] = useState(1)
  const { addItem, isLoading, cart } = useCart()
  const volume = useShopVolume()

  useEffect(() => {
    if (!open || data) return
    let live = true
    Promise.all([
      fetch(`/api/products/${productId}?depth=1`).then((r) => r.json()),
      fetch(
        `/api/variants?where[product][equals]=${productId}&where[inventory][greater_than]=0&depth=2&limit=50&sort=id`,
      ).then((r) => r.json()),
    ])
      .then(([product, v]) => {
        if (!live) return
        const variants = (v?.docs ?? []) as Variant[]
        setData({ product, variants })
        // Start where the card does: the colour of the product's first photo (the card shows it), the cheapest
        // size of it; else the cheapest variant in stock (the list comes in the admin's order, oldest first)
        const cover = (product?.gallery ?? []).find(
          (g: { image?: unknown }) => g.image,
        )?.variantOption
        const coverId = typeof cover === 'object' ? cover?.id : cover
        const cheapest = (list: Variant[]) =>
          [...list].sort((a, b) => (a.priceInUAH ?? 0) - (b.priceInUAH ?? 0) || a.id - b.id)[0]
        const first =
          cheapest(coverId ? variants.filter((x) => optionIds(x).includes(coverId)) : []) ??
          cheapest(variants)
        if (first) {
          const start: Record<number, number> = {}
          for (const raw of first.options ?? []) {
            const o = optOf(raw)
            const t = o && typeOf(o)
            if (o && t) start[t.id] = o.id
          }
          setChosen(start)
        }
      })
      .catch(() => live && toast.error('Не вдалося завантажити товар'))
    return () => {
      live = false
    }
  }, [open, data, productId])

  const p = data?.product
  const images = (p?.gallery ?? []).map((g) => media(g.image)).filter((m): m is Media => !!m?.url)
  const { swatchFor } = useVariantDisplay()
  const groups = useMemo(
    () => groupsOf(data?.variants ?? [], data?.product.gallery, swatchFor),
    [data, swatchFor],
  )
  const photos = useMemo(() => optionPhotos(data?.product.gallery), [data])
  const picked = Object.values(chosen)
  // The product's brand (a brand category), shown above the title
  const brand =
    (p?.categories ?? []).find(
      (c): c is Category =>
        typeof c === 'object' && !!c && (c as Category).kind === 'brand' && !!(c as Category).slug,
    ) ?? null
  const variant =
    data?.variants.find(
      (v) => picked.length > 0 && picked.every((id) => optionIds(v).includes(id)),
    ) ?? null
  // Variants of this product in the cart (their option ids): a check on the options already there
  const cartIds = (cart?.items ?? [])
    .map((i) => (typeof i.variant === 'object' ? i.variant?.id : i.variant))
    .map((id) => data?.variants.find((v) => v.id === id))
    .filter((v): v is Variant => !!v)
    .map(optionIds)
  const inCartWith = (g: Group, o: Opt) =>
    cartIds.some(
      (ids) =>
        ids.includes(o.id) &&
        groups.every((x) => x.id === g.id || !chosen[x.id] || ids.includes(chosen[x.id])),
    )
  // A combination of this option with the other chosen ones is in stock
  const available = (g: Group, o: Opt) =>
    (data?.variants ?? []).some((v) => {
      const ids = optionIds(v)
      return (
        ids.includes(o.id) &&
        groups.every((x) => x.id === g.id || !chosen[x.id] || ids.includes(chosen[x.id]))
      )
    })
  function choose(g: Group, o: Opt) {
    const next = { ...chosen, [g.id]: o.id }
    const exact = (data?.variants ?? []).some((v) =>
      Object.values(next).every((id) => optionIds(v).includes(id)),
    )
    if (!exact) {
      // Jump to a variant with this option that is in stock
      const v = (data?.variants ?? []).find((x) => optionIds(x).includes(o.id))
      if (v)
        for (const raw of v.options ?? []) {
          const op = optOf(raw)
          const t = op && typeOf(op)
          if (op && t) next[t.id] = op.id
        }
    }
    setChosen(next)
  }
  // The photo of the chosen colour (a gallery photo tied to a chosen option)
  const gallery = data?.product.gallery ?? []
  const photoFor = gallery
    .filter((g) => !!media(g.image)?.url)
    .findIndex((g) => {
      const id = typeof g.variantOption === 'object' ? g.variantOption?.id : g.variantOption
      return !!id && picked.includes(id)
    })
  useEffect(() => {
    const el = track.current
    if (!el || photoFor < 0) return
    el.scrollTo({ left: photoFor * el.clientWidth, behavior: 'smooth' })
  }, [photoFor])
  const price = variant?.priceInUAH ?? p?.priceInUAH
  const compareAt = variant ? variant.compareAtPriceInUAH : p?.compareAtPriceInUAH
  const tiers = p ? tiersFor(p, volume).tiers.filter((t) => t.percent > 0) : []
  const about = p ? p.meta?.description || plainText(p.description) : ''
  const specs = (p?.specs ?? [])
    .filter((x) => x.name && x.value)
    .sort((a, b) => Number(SPEC_LATER.test(a.name)) - Number(SPEC_LATER.test(b.name)))
    .slice(0, 3)
  const stock = variant ? (variant.inventory ?? 0) : (p?.inventory ?? 0)
  const canBuy = !!p && (p.enableVariants ? !!variant : stock > 0)
  const maxQty = Math.max(1, Math.min(stock || 1, 99))

  async function add() {
    if (!p) return
    try {
      await addItem({ product: p.id, variant: variant?.id ?? undefined }, qty)
      setQty(1)
      onClose()
      announceCartAdd({
        productId: p.id,
        title: p.title,
        image: images[0]?.url ?? null,
        options: variant ? optionLabel(variant) : undefined,
        price: price ?? 0,
        quantity: qty,
        categories: p.categories,
      })
    } catch {
      toast.error('Не вдалося додати товар. Спробуйте ще раз.')
    }
  }

  return {
    titleId,
    track,
    slide,
    setSlide,
    qty,
    setQty,
    isLoading,
    p,
    images,
    groups,
    photos,
    brand,
    variant,
    chosen,
    inCartWith,
    available,
    choose,
    price,
    compareAt,
    tiers,
    about,
    specs,
    stock,
    canBuy,
    maxQty,
    add,
    swatchFor,
  }
}
