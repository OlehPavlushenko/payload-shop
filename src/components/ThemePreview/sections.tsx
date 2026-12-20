// The page builder's preview refreshes one section in place: a field changed in one section → the frame asks the
// server for that section alone (./renderSection) instead of the whole page, and this keeps the answer. BuilderSlot
// wraps each section of a page in draft mode (blocks/RenderBlocks, only when the page passes `rev`): it shows the
// fresh copy while that copy is newer than what the server page last sent (`rev` = the draft's updatedAt), so a later
// full refresh takes over by itself with no flash of the old section. A tiny store outside React state, read with
// useSyncExternalStore (ThemePreview, outside the page tree, writes it). React only.
'use client'

import React, { useSyncExternalStore, type ReactNode } from 'react'

type Fresh = { rev: string; node: ReactNode }

const fresh = new Map<string, Fresh>()
const listeners = new Set<() => void>()

const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

/** Keep a section's fresh copy (an older answer arriving late is ignored). */
export function setFreshSection(id: string, value: Fresh) {
  const had = fresh.get(id)
  if (had && had.rev >= value.rev) return
  fresh.set(id, value)
  for (const fn of listeners) fn()
}

export function BuilderSlot({
  id,
  rev,
  children,
}: {
  id: string
  rev: string
  children: ReactNode
}) {
  const mine = useSyncExternalStore(
    subscribe,
    () => fresh.get(id),
    () => undefined,
  )
  return <>{mine && mine.rev > rev ? mine.node : children}</>
}
