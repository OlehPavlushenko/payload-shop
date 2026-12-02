// Shop settings the storefront's client components need (from the CheckoutSettings global, read by the root
// layout): the free-delivery threshold in kopecks (0 = no free delivery) and the shop's quantity-break tiers;
// useFreeShipping() / useShopVolume() read them. Also
// remembers where the visitor came from on every page load (lib/attribution rememberVisit), for the order's
// channel, and counts the visit (lib/analytics). Client component; no other imports.
'use client'

import React, { createContext, useContext, useEffect } from 'react'

import { track } from '@/lib/analytics'
import { rememberVisit } from '@/lib/attribution'
import type { ShopVolume } from '@/lib/quantityBreaks'
import { FREE_SHIPPING_THRESHOLD } from '@/lib/shipping'

type Settings = { freeShipping: number; volume?: ShopVolume | null }
const Ctx = createContext<Settings>({ freeShipping: FREE_SHIPPING_THRESHOLD })

export function ShopSettingsProvider({ freeShipping, volume, children }: Settings & { children: React.ReactNode }) {
  useEffect(() => {
    rememberVisit()
    track('visit')
  }, [])
  return <Ctx.Provider value={{ freeShipping, volume }}>{children}</Ctx.Provider>
}

/** Kopecks from which a branch / postomat delivery is free; 0 = never. */
export const useFreeShipping = () => useContext(Ctx).freeShipping

/** The shop's default «Більше — вигідніше» tiers (lib/quantityBreaks). */
export const useShopVolume = () => useContext(Ctx).volume ?? null
