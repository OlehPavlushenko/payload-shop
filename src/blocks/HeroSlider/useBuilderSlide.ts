// The hero slider in the page builder's preview (client): when the owner opens a slide's row in the builder,
// components/ThemePreview passes «bh-builder-slide» {id: block id, index}; the slider whose section is that block
// shows that slide and holds it (no autoplay) until the row is closed (index null). Elsewhere it does nothing.
'use client'

import { useEffect, useRef, useState } from 'react'

export function useBuilderSlide(go: (to: number) => void) {
  const root = useRef<HTMLDivElement>(null)
  const [held, setHeld] = useState(false)
  const goRef = useRef(go)
  useEffect(() => {
    goRef.current = go
  })
  useEffect(() => {
    const on = (e: Event) => {
      const { id, index } = (e as CustomEvent<{ id: string; index: number | null }>).detail
      if (root.current?.closest('[data-block]')?.getAttribute('data-block') !== id) return
      setHeld(index != null)
      if (index != null) goRef.current(index)
    }
    window.addEventListener('bh-builder-slide', on)
    return () => window.removeEventListener('bh-builder-slide', on)
  }, [])
  return { root, held }
}
