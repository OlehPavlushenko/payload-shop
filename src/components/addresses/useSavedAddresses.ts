// The signed-in buyer's saved addresses, newest first, without the ones deleted on this visit. The ecommerce plugin has
// no delete and keeps its old list when the last address goes, so the deleted ids are remembered here for the whole
// page session (the cabinet and the checkout read the same list). Uses the plugin's useAddresses and utilities/api.
'use client'

import { useAddresses } from '@payloadcms/plugin-ecommerce/client/react'
import { useMemo, useSyncExternalStore } from 'react'

import type { Address } from '@/payload-types'
import { api } from '@/utilities/api'

const NONE: ReadonlySet<number> = new Set()
let gone = NONE
const listeners = new Set<() => void>()
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}

/** Deletes the address on the server (only its owner's session may), then drops it from every list on the page. */
export async function deleteAddress(id: number): Promise<void> {
  await api(`/api/addresses/${id}?depth=0`, undefined, {
    method: 'DELETE',
    fallback: 'Не вдалося видалити. Спробуйте ще раз.',
  })
  gone = new Set([...gone, id])
  listeners.forEach((fn) => fn())
}

export function useSavedAddresses(): Address[] {
  const { addresses } = useAddresses()
  const removed = useSyncExternalStore(
    subscribe,
    () => gone,
    () => NONE,
  )
  return useMemo(
    () => ((addresses ?? []) as Address[]).filter((a) => !removed.has(a.id)),
    [addresses, removed],
  )
}
