// The product page's current choice: which variant is selected (from ?variant=<id> in the URL, ?option=<id> from a
// card's colour swatch, or by default the cheapest one in stock), its options per variant type, price (and old sale price) and stock, plus the URL a
// click on another option leads to. Shared by the variant pills, price, stock line, buy buttons and the
// phone's sticky bar so they always agree. Uses ./ProductParams (the address parameters of the cached page),
// next/navigation and Payload product types.
'use client'

import type { Product, Variant, VariantOption, VariantType } from '@/payload-types'

import { createUrl } from '@/utilities/createUrl'
import { usePathname } from 'next/navigation'
import { useMemo } from 'react'

import { optionText } from '@/lib/swatch'

import { useProductParams } from './ProductParams'
import { defaultChoice } from './variantPhotos'

const idOf = (v: unknown) => String(v && typeof v === 'object' ? (v as { id: unknown }).id : v)

export type OptionState = {
  option: VariantOption
  /** Shown as chosen. */
  active: boolean
  /** A variant with this option and the other chosen options exists and is in stock. */
  available: boolean
  /** Some variant with this option is in stock (maybe with other options): a click switches the rest. */
  elsewhere: boolean
  /** Where a click leads (always somewhere: the closest variant that has this option). */
  href: string
}

export function useProductSelection(product: Product) {
  const searchParams = useProductParams()
  const pathname = usePathname()

  return useMemo(() => {
    const variants = (product.variants?.docs ?? []).filter(
      (v): v is Variant => !!v && typeof v === 'object',
    )
    const hasVariants = Boolean(product.enableVariants && variants.length)
    const optionIDs = (v: Variant) => (v.options ?? []).map(idOf)
    const inStock = (v: Variant) => (v.inventory ?? 0) > 0

    // Default: the cheapest variant in stock, on equal prices the first photo's (like the storefront's «від …» price), else the first one.
    const byPrice = [...variants].sort(defaultChoice(product.gallery))
    const defaultVariant = byPrice.find(inStock) ?? byPrice[0]

    const fromURL = variants.find((v) => String(v.id) === searchParams.get('variant'))
    // ?option=<id> (a card's colour swatch): the cheapest variant in stock with that option
    const wantedOption = searchParams.get('option')
    const fromOption = wantedOption
      ? (byPrice.find((v) => inStock(v) && optionIDs(v).includes(wantedOption)) ??
        byPrice.find((v) => optionIDs(v).includes(wantedOption)))
      : undefined
    const selectedVariant = hasVariants ? (fromURL ?? fromOption ?? defaultVariant) : undefined
    const selectedIDs = new Set(selectedVariant ? optionIDs(selectedVariant) : [])

    // Variant types are shared across the store (e.g. «Розмір»): keep only values this product's variants use.
    const usedIDs = new Set(variants.flatMap(optionIDs))
    const types = (product.variantTypes ?? [])
      .filter((t): t is VariantType => !!t && typeof t === 'object')
      .map((t) => {
        const options = (t.options?.docs ?? []).filter(
          (o): o is VariantOption => !!o && typeof o === 'object' && usedIDs.has(String(o.id)),
        )
        return { type: t, options }
      })
      .filter((t) => t.options.length)

    const urlFor = (variant: Variant) => {
      const params = new URLSearchParams(searchParams.toString())
      params.delete('image')
      params.delete('option')
      params.set('variant', String(variant.id))
      // One param per variant type too, like the template (the gallery matches images by these).
      for (const { type, options } of types) {
        const chosen = options.find((o) => optionIDs(variant).includes(String(o.id)))
        if (chosen) params.set(type.name, String(chosen.id))
      }
      return createUrl(pathname, params)
    }

    const groups = types.map(({ type, options }) => {
      const typeIDs = new Set(options.map((o) => String(o.id)))
      const states: OptionState[] = options.map((option) => {
        const id = String(option.id)
        // The other chosen options stay; this type's value becomes `option`.
        const wanted = [...selectedIDs].filter((x) => !typeIDs.has(x)).concat(id)
        const exact = variants.find((v) => wanted.every((w) => optionIDs(v).includes(w)))
        // No exact match: the variant with this option that keeps most of the current choice, in stock first.
        const closest =
          exact ??
          variants
            .filter((v) => optionIDs(v).includes(id))
            .sort((a, b) => {
              const score = (v: Variant) =>
                optionIDs(v).filter((x) => selectedIDs.has(x)).length + (inStock(v) ? 10 : 0)
              return score(b) - score(a)
            })[0]
        return {
          option,
          active: selectedIDs.has(id),
          available: Boolean(exact && inStock(exact)),
          elsewhere: variants.some((v) => inStock(v) && optionIDs(v).includes(id)),
          href: closest ? urlFor(closest) : createUrl(pathname, searchParams),
        }
      })
      const chosen = states.find((s) => s.active)?.option
      return { type, options: states, chosen }
    })

    const price = selectedVariant ? selectedVariant.priceInUAH : product.priceInUAH
    // Old (compare-at) price of the same choice; null/undefined when not on sale.
    const compareAt = selectedVariant
      ? selectedVariant.compareAtPriceInUAH
      : product.compareAtPriceInUAH
    const inventory = hasVariants ? (selectedVariant?.inventory ?? 0) : (product.inventory ?? 0)
    const optionsLabel = groups
      .map((g) => g.chosen && optionText(g.type.label, g.chosen.label))
      .filter(Boolean)
      .join(' / ')

    return { hasVariants, selectedVariant, groups, price, compareAt, inventory, optionsLabel }
  }, [product, searchParams, pathname])
}
