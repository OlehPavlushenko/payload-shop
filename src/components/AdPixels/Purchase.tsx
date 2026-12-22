'use client'
// The thank-you page's purchase for the ad pixels (app «ads»): once the order counts as a sale (paid, cash on
// delivery, bank transfer) it calls lib/ads/browser adPurchase — Google Ads with Enhanced Conversions, Meta's and
// TikTok's Purchase deduplicated with the server's. Waits up to a few seconds for the pixel loader. Renders nothing.
import { useEffect } from 'react'

import { adPurchase, adReady, type AdItem } from '@/lib/ads/browser'

type Props = {
  number: number | string
  total: number
  items: AdItem[]
  email?: string | null
  phone?: string | null
}

export function AdPurchase(props: Props) {
  useEffect(() => {
    let tries = 0
    const timer = window.setInterval(() => {
      if (adReady() || ++tries > 10) {
        window.clearInterval(timer)
        adPurchase(props)
      }
    }, 400)
    return () => window.clearInterval(timer)
    // once per order
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.number])
  return null
}
