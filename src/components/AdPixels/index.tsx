// The ad pixels' public ids for the storefront (app «ads»): reads the «Реклама й конверсії» global on the server
// and passes ONLY the public ids (GA4 G-…, Google Ads AW-… and label, Meta pixel, the server GTM address) to the
// client loader — the API secret and the Conversions API token never leave the server, nor go into Next's cache.
// Renders nothing while the app is off or nothing is filled. Uses lib/features, the Payload Local API, next/cache.
import configPromise from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'
import React from 'react'

import { featureOn } from '@/lib/features'
import type { AdIds } from '@/lib/ads/browser'

import { AdPixelsClient } from './Client'

const publicIds = unstable_cache(
  async (): Promise<AdIds> => {
    const payload = await getPayload({ config: configPromise })
    const s = await payload.findGlobal({ slug: 'ad-tracking', depth: 0, overrideAccess: true })
    const t = (v?: string | null) => (v ?? '').trim() || undefined
    const gtm = t(s.serverGtm?.url)
    return {
      ga4: /^G-[A-Z0-9]+$/.test(t(s.ga4?.measurementId) ?? '')
        ? t(s.ga4?.measurementId)
        : undefined,
      ads: /^AW-\d+$/.test(t(s.googleAds?.conversionId) ?? '')
        ? t(s.googleAds?.conversionId)
        : undefined,
      adsLabel: t(s.googleAds?.purchaseLabel),
      pixel: /^\d{6,20}$/.test(t(s.meta?.pixelId) ?? '') ? t(s.meta?.pixelId) : undefined,
      gtm: gtm && /^https:\/\/[\w.-]+(\/[\w./-]*)?$/.test(gtm) ? gtm.replace(/\/$/, '') : undefined,
    }
  },
  ['ad-tracking-public'],
  { tags: ['global_ad-tracking'] },
)

export async function AdPixels() {
  if (!featureOn('ads')) return null
  const ids = await publicIds()
  if (!ids.ga4 && !ids.ads && !ids.pixel) return null
  return <AdPixelsClient ids={ids} />
}
