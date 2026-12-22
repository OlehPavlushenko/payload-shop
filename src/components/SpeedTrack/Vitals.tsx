// Collects Core Web Vitals of the opened page (next/web-vitals) and sends them once, when the visitor leaves it or
// hides the tab: only then the reaction and the shifts are final. No personal data: the kind of page, phone or
// computer, the numbers. Uses lib/speed, POST /next/track.
'use client'

import { useReportWebVitals } from 'next/web-vitals'
import { useEffect } from 'react'

import { METRICS, pageKind, type SpeedMetric } from '@/lib/speed'

type Metric = Parameters<Parameters<typeof useReportWebVitals>[0]>[0]

// The page that was opened: moving on inside the shop doesn't change what was measured
const page = typeof window === 'undefined' ? 'other' : pageKind(openedPath())
const found = new Map<SpeedMetric, number>()
let sent = false

function openedPath(): string {
  const nav = performance.getEntriesByType('navigation')[0]
  try {
    return nav ? new URL(nav.name).pathname : location.pathname
  } catch {
    return location.pathname
  }
}

// Later pages opened inside the shop («soft» navigations) and returns by «Back» aren't this opening's speed
const report = (m: Metric) => {
  if (m.navigationType === 'soft-navigation' || m.navigationType === 'back-forward-cache') return
  if (m.name in METRICS) found.set(m.name as SpeedMetric, m.value)
}

function send() {
  if (sent || !found.size) return
  sent = true
  const device = window.matchMedia('(max-width: 767px)').matches ? 'phone' : 'desktop'
  const events = [...found].map(([metric, value]) => ({
    type: 'speed',
    metric,
    value: Math.round(value * 1000) / 1000,
    page,
    device,
  }))
  try {
    navigator.sendBeacon?.(
      '/next/track',
      new Blob([JSON.stringify({ events })], { type: 'application/json' }),
    )
  } catch {
    // not counted
  }
}

export function Vitals() {
  useReportWebVitals(report)
  useEffect(() => {
    // web-vitals reports the final numbers on the same event, in the window's capture phase: before this listener.
    // Not on pagehide: it comes first when a page is left, before those final numbers
    const onHide = () => {
      if (document.visibilityState === 'hidden') send()
    }
    document.addEventListener('visibilitychange', onHide)
    return () => document.removeEventListener('visibilitychange', onHide)
  }, [])
  return null
}
