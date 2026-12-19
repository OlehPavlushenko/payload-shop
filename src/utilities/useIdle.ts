// True once the browser is idle after the page loaded (requestIdleCallback, at most 3 s; 1.5 s where it is missing):
// for parts that may load later (promo popup, spin wheel, chat), so they stay out of the first load. Never in the
// admin's page builder frame (utilities/builderFrame): the owner edits the page there. Client hook.
'use client'

import { useEffect, useState } from 'react'

import { inBuilderFrame } from './builderFrame'

export function useIdle(): boolean {
  const [idle, setIdle] = useState(false)
  useEffect(() => {
    if (inBuilderFrame()) return
    const go = () => setIdle(true)
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(go, { timeout: 3000 })
      return () => window.cancelIdleCallback(id)
    }
    const t = setTimeout(go, 1500)
    return () => clearTimeout(t)
  }, [])
  return idle
}
