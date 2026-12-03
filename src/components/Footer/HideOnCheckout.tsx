// Hides its children on the checkout and thank-you pages (/checkout…): there the footer keeps only its bottom line
// (©, offer, privacy), so nothing leads the buyer away from the order. next/navigation usePathname.
'use client'

import { usePathname } from 'next/navigation'
import React from 'react'

export function HideOnCheckout({ children }: { children: React.ReactNode }) {
  const path = usePathname()
  if (path === '/checkout' || path.startsWith('/checkout/')) return null
  return <>{children}</>
}
