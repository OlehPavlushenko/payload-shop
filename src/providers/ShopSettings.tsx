// Shop settings the storefront's client components need (from the CheckoutSettings global, read by the root
// layout): the free-delivery threshold in kopecks (0 = no free delivery). useFreeShipping() reads it. Also
// remembers where the visitor came from on every page load (lib/attribution rememberVisit), for the order's
// channel. Client component; no other imports.
'use client'

import React, { createContext, useContext, useEffect } from 'react'

import { rememberVisit } from '@/lib/attribution'
import { FREE_SHIPPING_THRESHOLD } from '@/lib/shipping'

const Ctx = createContext<{ freeShipping: number }>({ freeShipping: FREE_SHIPPING_THRESHOLD })

export function ShopSettingsProvider({ freeShipping, children }: { freeShipping: number; children: React.ReactNode }) {
  useEffect(() => {
    rememberVisit()
  }, [])
  return <Ctx.Provider value={{ freeShipping }}>{children}</Ctx.Provider>
}

/** Kopecks from which a branch / postomat delivery is free; 0 = never. */
export const useFreeShipping = () => useContext(Ctx).freeShipping
