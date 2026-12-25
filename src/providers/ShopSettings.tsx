// Shop settings the storefront's client components need (from the CheckoutSettings global, read by the root
// layout): the free-delivery threshold in kopecks (0 = no free delivery), the shop's quantity-break tiers, the
// dispatch schedule (useDelivery, lib/deliveryEstimate), «Оплата частинами» (useInstallments) and the «Новинка»
// days (useNewDays), the bonus rules (useBonusRules, lib/bonuses), how variants look (useVariantDisplay: swatches as
// colour or photo, the card button for products with variants), the promo badges of automatic discounts
// (usePromoBadge, lib/discounts/promoBadges), the subscription rules (useSubRules), the course look and guarantee line
// (useCourse); useFreeShipping() / useShopVolume() read the first two. Also
// remembers where the visitor came from on every page load (lib/attribution rememberVisit), for the order's
// channel, and counts the visit (lib/analytics). Client component; no other imports.
'use client'

import React, { createContext, useContext, useEffect } from 'react'

import { track } from '@/lib/analytics'
import { rememberVisit } from '@/lib/attribution'
import type { BonusSettings } from '@/lib/bonuses'
import { badgeFor, type PromoBadge } from '@/lib/discounts/promoBadges'
import type { ShopVolume } from '@/lib/quantityBreaks'
import type { SubRules } from '@/lib/subscriptions'
import type { DeliverySettings } from '@/lib/deliveryEstimate'
import { FREE_SHIPPING_THRESHOLD } from '@/lib/shipping'

export type Installments = { enabled: boolean; maxMonths: number; minSum: number }
export type SwatchMode = 'colour' | 'photo'
export type VariantDisplay = {
  swatch: SwatchMode
  byType: Record<string, SwatchMode>
  cardButton: 'quick' | 'page'
  /** «Лише на сторінці товару»: no colour dots under the price on cards */
  hideOnCards?: boolean
  /** Variant type id → its name (lib/variantTypes.server) */
  typeLabels?: Record<string, string>
}
type Settings = {
  freeShipping: number
  volume?: ShopVolume | null
  delivery?: DeliverySettings | null
  installments?: Installments | null
  newDays?: number | null
  /** When the server rendered the page (ms): «Новинка» counts days up to it, so the HTML and hydration agree */
  renderedAt?: number
  bonuses?: BonusSettings | null
  variantDisplay?: VariantDisplay | null
  promoBadges?: PromoBadge[] | null
  /** «Підписка» rules, null when the app is off. */
  subscriptions?: SubRules | null
  /** «Курс прийому» look and the guarantee line under «У кошик» (CheckoutSettings.course). */
  course?: CourseSettings | null
}
export type CourseSettings = {
  pieces: boolean
  guarantee: string | null
  guaranteeLink: string | null
}
const Ctx = createContext<Settings>({ freeShipping: FREE_SHIPPING_THRESHOLD })

export function ShopSettingsProvider({
  children,
  ...settings
}: Settings & { children: React.ReactNode }) {
  useEffect(() => {
    rememberVisit()
    track('visit')
  }, [])
  return <Ctx.Provider value={settings}>{children}</Ctx.Provider>
}

/** The automatic discount's badge for a product («−10%» on the card, «−10% на Biox до неділі» on its page), or null. */
export const usePromoBadge = (product: { id: number; categories?: unknown; onSale?: boolean }) =>
  badgeFor(useContext(Ctx).promoBadges, product)

/** Every automatic promo that is on now (for a list of products: lib/discounts/promoBadges badgeFor). */
export const usePromoBadges = () => useContext(Ctx).promoBadges ?? null

/** Kopecks from which a branch / postomat delivery is free; 0 = never. */
export const useFreeShipping = () => useContext(Ctx).freeShipping

/** The shop's default «Більше — вигідніше» tiers (lib/quantityBreaks). */
export const useShopVolume = () => useContext(Ctx).volume ?? null

/** When the shop dispatches (lib/deliveryEstimate). */
export const useDelivery = () => useContext(Ctx).delivery ?? null

/** «Курс прийому» look (true unless the shop shows plain pieces) and the guarantee line. */
export const useCourse = () =>
  useContext(Ctx).course ?? { pieces: false, guarantee: null, guaranteeLink: null }

/** «Оплата частинами» settings, or null when off. */
export const useInstallments = () => {
  const i = useContext(Ctx).installments
  return i?.enabled ? i : null
}

/** Days a product counts as «Новинка» (0 = never). */
export const useNewDays = () => useContext(Ctx).newDays ?? 30

/** The server's render time (a cached page keeps its own), for date checks that must match the HTML. */
export const useRenderedAt = () => useContext(Ctx).renderedAt

/** The bonus rules, or null when the programme is off. */
export const useBonusRules = () => {
  const b = useContext(Ctx).bonuses
  return b?.enabled ? b : null
}

/** How variants look: colour swatches as a colour or the variant's photo (per type name), the card's button for
 * products with variants (quick view or the product page). */
export const useVariantDisplay = () => {
  const v = useContext(Ctx).variantDisplay
  return {
    swatchFor: (typeName?: string | null): SwatchMode =>
      (typeName && v?.byType[typeName]) || v?.swatch || 'colour',
    cardButton: v?.cardButton ?? 'quick',
    onCards: !v?.hideOnCards,
    typeLabel: (id?: number | null) => (id && v?.typeLabels?.[String(id)]) || null,
  }
}

/** «Підписка» rules (lib/subscriptions), or null when the app is off. */
export const useSubRules = () => useContext(Ctx).subscriptions ?? null
