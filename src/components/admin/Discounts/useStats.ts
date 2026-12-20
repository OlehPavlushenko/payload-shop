// useStats(days): the discounts' results from GET /api/discounts/stats (lib/discounts/adminEndpoints), fetched once
// per period and shared by every list cell (StatsCell) and the discount's «Результати» tab (StatsPanel). Client hook.
'use client'

import { useEffect, useState } from 'react'

import type { DiscountStats } from '@/lib/discounts/adminEndpoints'

export type StatsAnswer = { days: number; aovWithout: number; stats: Record<number, DiscountStats> }

const cache = new Map<number, Promise<StatsAnswer>>()

export function useStats(days: number) {
  const [data, setData] = useState<StatsAnswer | null>(null)
  useEffect(() => {
    let live = true
    if (!cache.has(days)) {
      const p = fetch(`/api/discounts/stats?days=${days}`, { credentials: 'include' }).then(
        (r) => r.json() as Promise<StatsAnswer>,
      )
      cache.set(days, p)
      // Fresh numbers on the next page open
      void p.catch(() => null).finally(() => setTimeout(() => cache.delete(days), 30000))
    }
    cache
      .get(days)!
      .then((d) => live && setData(d))
      .catch(() => live && setData({ days, aovWithout: 0, stats: {} }))
    return () => {
      live = false
    }
  }, [days])
  return data
}
