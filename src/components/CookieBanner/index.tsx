// Cookie consent (the theme's cookie-banner): CookieBanner is a light gate that mounts the card (./Banner, its own
// chunk via next/dynamic) only while the visitor hasn't decided yet or after «Налаштування cookie» — most visits
// carry none of its code. The choice helpers live in ./consent (readCookieConsent for the ad pixels,
// CookieSettingsLink for the footer). Uses utilities/useBrowser (mounted, the saved choice).
'use client'

import dynamic from 'next/dynamic'
import React, { useEffect, useState } from 'react'

import { useMounted, useStored } from '@/utilities/useBrowser'

import { KEY, OPEN_EVENT } from './consent'

export { CookieSettingsLink, readCookieConsent, type CookieConsent } from './consent'

const Banner = dynamic(() => import('./Banner').then((m) => m.Banner), { ssr: false })

export function CookieBanner({ heading, text }: { heading?: string | null; text?: string | null }) {
  const mounted = useMounted()
  const undecided = useStored(KEY) === null
  const [reopened, setReopened] = useState(false)
  const [shownOnce, setShownOnce] = useState(false)

  useEffect(() => {
    const reopen = () => setReopened(true)
    window.addEventListener(OPEN_EVENT, reopen)
    return () => window.removeEventListener(OPEN_EVENT, reopen)
  }, [])

  // Once mounted the card stays (it closes itself and listens to the reopen event from then on)
  const need = shownOnce || reopened || (mounted && undecided)
  if (need && !shownOnce) setShownOnce(true)
  if (!need) return null
  return <Banner heading={heading} reopen={reopened} text={text} />
}
