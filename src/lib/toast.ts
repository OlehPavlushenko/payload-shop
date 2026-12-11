// The storefront's toasts with sonner's API (toast(), .success, .error, .info, .message, .custom, .dismiss), but sonner
// itself is fetched on demand: the first toast (or the browser going idle, providers/Sonner) loads it and mounts the
// Toaster, then the call runs. Pages no longer carry ~14 KB of toast code for a message most visits never see.
// Import from here, never from 'sonner' (only providers/Sonner/LazyToaster does). Client only.
'use client'

import type { toast as SonnerToast } from 'sonner'

type T = typeof SonnerToast

/** providers/Sonner listens: mount the Toaster now (a toast is waiting) */
export const TOASTER_EVENT = 'toaster:need'

let markMounted: () => void = () => {}
const mounted = new Promise<void>((resolve) => {
  markMounted = resolve
})
/** Called by the Toaster's wrapper once it is subscribed, so a queued toast isn't lost */
export const toasterMounted = () => markMounted()

let loading: Promise<T> | null = null
function ready(): Promise<T> {
  if (!loading) {
    window.dispatchEvent(new Event(TOASTER_EVENT))
    loading = Promise.all([import('sonner'), mounted]).then(([m]) => m.toast)
  }
  return loading
}

const run = (f: (t: T) => unknown) => {
  void ready().then(f)
}

export const toast = Object.assign((...a: Parameters<T>) => run((t) => t(...a)), {
  success: (...a: Parameters<T['success']>) => run((t) => t.success(...a)),
  error: (...a: Parameters<T['error']>) => run((t) => t.error(...a)),
  info: (...a: Parameters<T['info']>) => run((t) => t.info(...a)),
  message: (...a: Parameters<T['message']>) => run((t) => t.message(...a)),
  custom: (...a: Parameters<T['custom']>) => run((t) => t.custom(...a)),
  dismiss: (...a: Parameters<T['dismiss']>) => run((t) => t.dismiss(...a)),
})
