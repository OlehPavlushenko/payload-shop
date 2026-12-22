// The ad pixels' public ids for the storefront (app «ads»): reads the «Реклама й конверсії» global on the server
// and passes ONLY the public ids (GA4 G-…, Google Ads AW-… and label, Meta and TikTok pixels, the server GTM address)
// to the client loader — the API secret and the Conversions API token never leave the server, nor go into Next's cache.
// Renders nothing while the app is off or nothing is filled. Uses lib/features, the Payload Local API, next/cache.
import configPromise from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'
import React from 'react'

import { featureOn } from '@/lib/features'
import type { AdIds } from '@/lib/ads/browser'
import { adId } from '@/lib/ads/ids'

import { AdPixelsClient } from './Client'

const publicIds = unstable_cache(
  async (): Promise<AdIds> => {
    const payload = await getPayload({ config: configPromise })
    const s = await payload.findGlobal({ slug: 'ad-tracking', depth: 0, overrideAccess: true })
    const t = (v?: string | null) => (v ?? '').trim() || undefined
    const gtm = t(s.serverGtm?.url)
    return {
      ga4: adId('ga4', s.ga4?.measurementId),
      ads: adId('ads', s.googleAds?.conversionId),
      adsLabel: t(s.googleAds?.purchaseLabel),
      pixel: adId('meta', s.meta?.pixelId),
      tiktok: adId('tiktok', s.tiktok?.pixelId),
      gtm: gtm && /^https:\/\/[\w.-]+(\/[\w./-]*)?$/.test(gtm) ? gtm.replace(/\/$/, '') : undefined,
    }
  },
  ['ad-tracking-public'],
  { tags: ['global_ad-tracking'] },
)

export async function AdPixels() {
  if (!featureOn('ads')) return null
  const ids = await publicIds()
  if (!ids.ga4 && !ids.ads && !ids.pixel && !ids.tiktok) return null
  return <AdPixelsClient ids={ids} />
}
