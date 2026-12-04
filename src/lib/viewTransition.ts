// Shared view-transition names and helpers for the photo morph «product card → product page»: the card
// (components/ProductCard) names its photo only on a plain click, the product page's main photo frame
// (components/product/Gallery) always carries the same name, and React's <ViewTransition share="morph"> pairs them
// during the route change. The animation itself (and prefers-reduced-motion) is in app/(app)/globals.css. No deps.
import type React from 'react'

/** The view-transition name that pairs a product's card photo with its page's photo. */
export const productPhotoTransition = (id: number | string) => `product-photo-${id}`

/** A left click without modifier keys: the link opens in this tab, so a morph makes sense. */
export const isPlainClick = (e: React.MouseEvent) =>
  e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey
