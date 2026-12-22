// Measures the page's speed for this visitor («Аналітика → Швидкість сайту»): the code comes when the browser is idle,
// so measuring doesn't slow what it measures (the browser keeps the numbers until then). Not in the admin's page
// builder frame (useIdle), not on a developer's server (its pages are slow by nature). Uses next/dynamic, utilities/useIdle, ./Vitals.
'use client'

import dynamic from 'next/dynamic'

import { useIdle } from '@/utilities/useIdle'

const Vitals = dynamic(() => import('./Vitals').then((m) => m.Vitals), { ssr: false })

export function SpeedTrack() {
  const idle = useIdle()
  return idle && process.env.NODE_ENV === 'production' ? <Vitals /> : null
}
