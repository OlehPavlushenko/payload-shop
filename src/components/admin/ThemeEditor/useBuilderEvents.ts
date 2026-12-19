// The page builder's listeners (client, for ./usePageBuilder): Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y undo and redo outside
// text fields (they have their own undo of the letters); the preview frame's messages (components/ThemePreview) —
// «ready» makes its sections clickable and outlines the open one again, «picked» opens the clicked section here and
// scrolls its row into view; and every change of the open section is outlined in the frame («select»).
'use client'

import { useEffect, useEffectEvent } from 'react'

export function useBuilderEvents({
  undo,
  redo,
  open,
  setOpen,
  setChoose,
  post,
}: {
  undo: () => void
  redo: () => void
  open: string | null
  setOpen: (id: string | null) => void
  setChoose: (at: number | null) => void
  post: (msg: Record<string, unknown>) => void
}) {
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return
    const el = e.target as HTMLElement | null
    if (el?.closest('input, textarea, select, [contenteditable="true"]')) return
    const k = e.key.toLowerCase()
    if (k === 'z' && !e.shiftKey) undo()
    else if ((k === 'z' && e.shiftKey) || k === 'y') redo()
    else return
    e.preventDefault()
  })
  useEffect(() => {
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const onFrame = useEffectEvent((e: MessageEvent) => {
    if (e.origin !== location.origin) return
    const m = e.data as { type?: string; id?: unknown }
    if (m?.type === 'theme-preview-ready') {
      post({ type: 'theme-preview-pick' })
      if (open) post({ type: 'theme-preview-select', id: open })
    } else if (m?.type === 'theme-preview-picked' && typeof m.id === 'string') {
      const id = m.id
      setChoose(null)
      setOpen(id)
      // The row in view once it has opened
      window.requestAnimationFrame(() =>
        document
          .querySelector(`[data-row="${CSS.escape(id)}"]`)
          ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }),
      )
    }
  })
  useEffect(() => {
    window.addEventListener('message', onFrame)
    return () => window.removeEventListener('message', onFrame)
  }, [])

  useEffect(() => {
    post({ type: 'theme-preview-select', id: open })
  }, [open, post])
}
