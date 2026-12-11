// sonner's Toaster in the site's theme, bottom left — its own chunk (providers/Sonner mounts it on demand); tells
// lib/toast when it is subscribed, so the toast that asked for it shows.
'use client'

import React, { useEffect } from 'react'
import { Toaster } from 'sonner'

import { toasterMounted } from '@/lib/toast'

export function LazyToaster({ theme }: { theme: 'light' | 'dark' }) {
  // Runs after the Toaster's own effects (a child's effects come first): it is listening by now
  useEffect(() => toasterMounted(), [])
  return <Toaster position="bottom-left" richColors theme={theme} />
}
