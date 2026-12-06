// Checkout switches for the footer: HideOnCheckout hides its children on the checkout and thank-you pages (/checkout…),
// OnlyOnCheckout shows them only there — the footer swaps its columns and bottom bar for one compact line, so nothing
// leads the buyer away from the order. next/navigation usePathname.
'use client'

import { usePathname } from 'next/navigation'
import React from 'react'

const onCheckout = (path: string) => path === '/checkout' || path.startsWith('/checkout/')

export function HideOnCheckout({ children }: { children: React.ReactNode }) {
  return onCheckout(usePathname()) ? null : <>{children}</>
}

export function OnlyOnCheckout({ children }: { children: React.ReactNode }) {
  return onCheckout(usePathname()) ? <>{children}</> : null
}
