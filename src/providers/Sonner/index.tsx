// Toasts (sonner) in the site's theme, bottom left. The Toaster (./LazyToaster) is mounted only when the browser is
// idle or a toast asks for it (lib/toast TOASTER_EVENT), so its code stays out of the first load. Uses providers/Theme.
'use client'

import dynamic from 'next/dynamic'
import React, { useEffect, useState } from 'react'

import { TOASTER_EVENT } from '@/lib/toast'
import { useTheme } from '@/providers/Theme'
import { useIdle } from '@/utilities/useIdle'

const LazyToaster = dynamic(() => import('./LazyToaster').then((m) => m.LazyToaster), {
  ssr: false,
})

export const SonnerProvider = ({ children }: { children?: React.ReactNode }) => {
  const { theme } = useTheme()
  const idle = useIdle()
  const [asked, setAsked] = useState(false)

  useEffect(() => {
    const need = () => setAsked(true)
    window.addEventListener(TOASTER_EVENT, need)
    return () => window.removeEventListener(TOASTER_EVENT, need)
  }, [])

  return (
    <>
      {children}
      {(idle || asked) && <LazyToaster theme={theme === 'dark' ? 'dark' : 'light'} />}
    </>
  )
}
