// Undo / redo of the page builder (./usePageBuilder): earlier and undone states of one page's sections, up to 50
// steps; typing in one field (the same `kind` within 1.5 s) is one step, not one per letter. Plain React state.
'use client'

import { useRef, useState } from 'react'

import type { Doc } from './builderKit'

export function useUndoHistory() {
  const [past, setPast] = useState<Doc[]>([])
  const [future, setFuture] = useState<Doc[]>([])
  // The last change's kind (one field of one section)
  const lastEdit = useRef<{ kind: string; at: number } | null>(null)
  return {
    canUndo: past.length > 0,
    canRedo: future.length > 0,
    /** Another page was opened, or the draft was dropped: no steps */
    clear() {
      setPast([])
      setFuture([])
    },
    /** A change by the owner: `before` becomes an undo step (unless it continues typing in the same field) */
    record(before: Doc | null, kind?: string) {
      const now = Date.now()
      const same = kind && lastEdit.current?.kind === kind && now - lastEdit.current.at < 1500
      if (before && !same) setPast((p) => [...p.slice(-49), before])
      setFuture([])
      lastEdit.current = kind ? { kind, at: now } : null
    },
    /** The state to go back to from `now` (null: none) */
    undo(now: Doc | null) {
      const prev = past.at(-1)
      if (!now || !prev) return null
      setPast(past.slice(0, -1))
      setFuture([now, ...future])
      lastEdit.current = null
      return prev
    },
    /** The undone state to go forward to from `now` (null: none) */
    redo(now: Doc | null) {
      const [next, ...rest] = future
      if (!now || !next) return null
      setFuture(rest)
      setPast([...past, now])
      lastEdit.current = null
      return next
    },
  }
}
