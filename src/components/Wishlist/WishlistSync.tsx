// Keeps «Обране» of a logged-in buyer in their account (/next/wishlist), so clearing the browser storage or
// another device doesn't lose it. After login: a list made before logging in (anonymous) is merged with the
// account's; a list this browser already synced for the same buyer gives way to the account's (removals made
// elsewhere stay removed); another buyer's list on a shared device is replaced. Then every change is sent
// (debounced). On logout the browser copy is cleared — it stays in the account. Renders nothing; uses
// providers/Auth and ./store.
'use client'

import { useEffect, useRef } from 'react'

import { cleanWishlist, mergeWishlists, type WishlistItem } from '@/lib/wishlist'
import { useAuth } from '@/providers/Auth'

import { getWishlist, replaceWishlist, WISHLIST_EVENT } from './store'

const OWNER = 'bh-wishlist-owner'

const readOwner = () => {
  try {
    return localStorage.getItem(OWNER)
  } catch {
    return null
  }
}
const writeOwner = (id: string | null) => {
  try {
    if (id) localStorage.setItem(OWNER, id)
    else localStorage.removeItem(OWNER)
  } catch {
    // storage blocked: nothing to remember
  }
}

const send = (items: WishlistItem[]) =>
  fetch('/next/wishlist', {
    body: JSON.stringify({ items }),
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    keepalive: true,
    method: 'PUT',
  }).catch(() => undefined)

export function WishlistSync() {
  const { user, status } = useAuth()
  const userId = user?.id != null ? String(user.id) : null
  const sent = useRef<string | null>(null)

  // Logged out on purpose: the list belongs to the account, not to this browser
  useEffect(() => {
    if (status !== 'loggedOut' || !readOwner()) return
    writeOwner(null)
    sent.current = null
    replaceWishlist([])
  }, [status])

  useEffect(() => {
    if (!userId) return
    let alive = true
    let timer: ReturnType<typeof setTimeout> | undefined

    const onChange = () => {
      if (sent.current === null) return // the first sync hasn't finished yet
      clearTimeout(timer)
      timer = setTimeout(() => {
        const items = getWishlist()
        const json = JSON.stringify(items)
        if (json === sent.current) return
        sent.current = json
        void send(items)
      }, 400)
    }
    window.addEventListener(WISHLIST_EVENT, onChange)
    window.addEventListener('storage', onChange)

    void (async () => {
      const res = await fetch('/next/wishlist', {
        credentials: 'include',
        cache: 'no-store',
      }).catch(() => null)
      if (!alive || !res?.ok) return
      const data = (await res.json().catch(() => null)) as { items?: unknown } | null
      if (!alive) return
      const server = cleanWishlist(data?.items)
      const owner = readOwner()
      const local = getWishlist()
      const items = owner ? server : mergeWishlists(local, server)
      writeOwner(userId)
      if (JSON.stringify(items) !== JSON.stringify(local)) replaceWishlist(items)
      sent.current = JSON.stringify(items)
      if (sent.current !== JSON.stringify(server)) void send(items)
    })()

    return () => {
      alive = false
      clearTimeout(timer)
      window.removeEventListener(WISHLIST_EVENT, onChange)
      window.removeEventListener('storage', onChange)
    }
  }, [userId])

  return null
}
