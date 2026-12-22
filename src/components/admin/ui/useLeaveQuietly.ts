'use client'
// Reloading or leaving an edit form on purpose (a saved variants table, «Сховати з сайту», an AI text written into
// the draft, «Піти» in our own window) without the browser's grey «leave the page?» window: our own beforeunload
// guards read `leaving.now`, Payload's guard goes with the form's «modified» flag, set off first.
// Client hook: @payloadcms/ui useForm, react-dom flushSync.
import { useForm } from '@payloadcms/ui'
import { useCallback } from 'react'
import { flushSync } from 'react-dom'

/** On while the page is being left on purpose: our beforeunload handlers stay quiet. */
export const leaving = { now: false }

/** (href) → goes there, (nothing) → reloads, both without the browser's «leave?». */
export function useLeaveQuietly() {
  const { setModified } = useForm()
  return useCallback(
    (href?: string | null) => {
      leaving.now = true
      flushSync(() => setModified(false))
      // a tick later: Payload's beforeunload listener goes with the re-render
      window.setTimeout(() => (href ? window.location.assign(href) : window.location.reload()), 30)
    },
    [setModified],
  )
}
