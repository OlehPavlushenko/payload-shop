// Storefront overlays (mounted once in the root layout): the promo popup, the spin wheel and the cookie banner,
// configured in the Promo global («Попапи й колесо») and the cookie-banner global. Server component: reads the cached global and the
// popup's products (card fields, cached with the global's tag); popup and wheel only with the «popups» feature, then hands them to the client components (./Deferred: loaded after the page is ready).
// The banner's texts come from the cookie-banner global (moved out of promo 2026-12-14). Uses the Payload Local API,
// next/cache and getCachedGlobal.
import configPromise from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'
import React from 'react'

import { CookieBanner } from '@/components/CookieBanner'
import type { ProductCardData } from '@/components/ProductCard'
import { cardPopulate, cardSelect, trimCard } from '@/components/SearchPanel/query'
import { featureOn } from '@/lib/features'
import { getCachedGlobal } from '@/utilities/getGlobals'

import { DeferredPromoPopup as PromoPopup, DeferredSpinWheel as SpinWheel } from './Deferred'

const popupProducts = (ids: number[]) =>
  unstable_cache(
    async () => {
      if (!ids.length) return []
      const payload = await getPayload({ config: configPromise })
      const { docs } = await payload.find({
        collection: 'products',
        depth: 1,
        pagination: false,
        overrideAccess: false,
        where: { and: [{ id: { in: ids } }, { _status: { equals: 'published' } }] },
        select: cardSelect,
        populate: cardPopulate,
      })
      // Keep the order chosen in the admin; only what the card reads (populated categories are huge)
      return ids
        .map((id) => docs.find((d) => d.id === id))
        .filter(Boolean)
        .map((d) => trimCard(d!)) as ProductCardData[]
    },
    ['promo-popup-products', ids.join(',')],
    { tags: ['global_promo'], revalidate: 600 },
  )()

export async function Overlays() {
  const [promo, cookies] = await Promise.all([
    getCachedGlobal('promo', 0)(),
    getCachedGlobal('cookie-banner', 0)(),
  ])
  // The wheel's prize codes stay on the server (/next/spin hands out personal copies): never in the page's data
  const ids = (promo.popup?.products ?? []).map((p) => (typeof p === 'object' ? p.id : p))
  // The popup and the wheel belong to the «popups» feature (lib/features); the cookie banner is always there
  const popups = featureOn('popups')
  const products = popups && promo.popup?.enabled ? await popupProducts(ids) : []

  return (
    <>
      {popups && promo.popup?.enabled && <PromoPopup products={products} settings={promo.popup} />}
      {popups && promo.wheel?.enabled && (
        <SpinWheel
          settings={{
            ...promo.wheel,
            segments: (promo.wheel.segments ?? []).map((seg) => ({ ...seg, code: '' })),
          }}
        />
      )}
      {cookies?.enabled && <CookieBanner heading={cookies.heading} text={cookies.text} />}
    </>
  )
}
