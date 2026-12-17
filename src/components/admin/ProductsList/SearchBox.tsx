// The products list's search box (./index.tsx, inside its GET form): the list follows the typing — 350 ms after the
// last key the address gets ?q= (page reset, tab / brand / category kept) through router.replace, so the server list
// re-renders while the box keeps its focus and text. Enter still submits the form. Client component: next/navigation.
'use client'

import { useRouter } from 'next/navigation'
import React, { useEffect, useRef, useTransition } from 'react'

export function SearchBox({ defaultValue }: { defaultValue: string }) {
  const router = useRouter()
  const timer = useRef<number | undefined>(undefined)
  const [, startTransition] = useTransition()

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const follow = (value: string) => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      const q = value.trim().slice(0, 80)
      // the address as it is now (a tab or filter may have changed since the key was pressed)
      const next = new URLSearchParams(window.location.search)
      if (q === (next.get('q') ?? '')) return
      if (q) next.set('q', q)
      else next.delete('q')
      next.delete('page')
      const query = next.toString()
      startTransition(() =>
        router.replace(query ? `?${query}` : window.location.pathname, { scroll: false }),
      )
    }, 350)
  }

  return (
    <input
      aria-label="Пошук товарів"
      defaultValue={defaultValue}
      name="q"
      onChange={(e) => follow(e.target.value)}
      placeholder="Назва або артикул"
      type="search"
    />
  )
}
