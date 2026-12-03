// Shop settings the storefront's client components need (from the CheckoutSettings global, read by the root
// layout): the free-delivery threshold in kopecks (0 = no free delivery), the shop's quantity-break tiers, the
// dispatch schedule (useDelivery, lib/deliveryEstimate), «Оплата частинами» (useInstallments) and the «Новинка»
// days (useNewDays), the bonus rules (useBonusRules, lib/bonuses); useFreeShipping() / useShopVolume() read the first two. Also
// remembers where the visitor came from on every page load (lib/attribution rememberVisit), for the order's
// channel, and counts the visit (lib/analytics). Client component; no other imports.
'use client'

import React, { createContext, useContext, useEffect } from 'react'

import { track } from '@/lib/analytics'
import { rememberVisit } from '@/lib/attribution'
import type { BonusSettings } from '@/lib/bonuses'
import type { ShopVolume } from '@/lib/quantityBreaks'
import type { DeliverySettings } from '@/lib/deliveryEstimate'
import { FREE_SHIPPING_THRESHOLD } from '@/lib/shipping'

export type Installments = { enabled: boolean; maxMonths: number; minSum: number }
type Settings = {
  freeShipping: number
  volume?: ShopVolume | null
  delivery?: DeliverySettings | null
  installments?: Installments | null
  newDays?: number | null
  bonuses?: BonusSettings | null
}
const Ctx = createContext<Settings>({ freeShipping: FREE_SHIPPING_THRESHOLD })

export function ShopSettingsProvider({ children, ...settings }: Settings & { children: React.ReactNode }) {
  useEffect(() => {
    rememberVisit()
    track('visit')
  }, [])
  return <Ctx.Provider value={settings}>{children}</Ctx.Provider>
}

/** Kopecks from which a branch / postomat delivery is free; 0 = never. */
export const useFreeShipping = () => useContext(Ctx).freeShipping

/** The shop's default «Більше — вигідніше» tiers (lib/quantityBreaks). */
export const useShopVolume = () => useContext(Ctx).volume ?? null

/** When the shop dispatches (lib/deliveryEstimate). */
export const useDelivery = () => useContext(Ctx).delivery ?? null

/** «Оплата частинами» settings, or null when off. */
export const useInstallments = () => {
  const i = useContext(Ctx).installments
  return i?.enabled ? i : null
}

/** Days a product counts as «Новинка» (0 = never). */
export const useNewDays = () => useContext(Ctx).newDays ?? 30

/** The bonus rules, or null when the programme is off. */
export const useBonusRules = () => {
  const b = useContext(Ctx).bonuses
  return b?.enabled ? b : null
}
