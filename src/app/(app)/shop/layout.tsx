// Shop layout: a Suspense boundary for the page's client parts (sort select reads the URL). The page
// itself draws the title band, categories, toolbar and grid.
import React, { Suspense } from 'react'

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={null}>{children}</Suspense>
}
