// «Видалено · Повернути»: a line removed from the cart (the bin, or «−» at one) disappears at once (hidden while the
// request runs) and, once the server has removed it, leaves a short row in its place for 6 seconds; «Повернути» puts
// the same product / variant and quantity back. «Повернути» appears only after the removal finished, so it can't race
// it (pressed early, the removal landed after the re-add and the product was lost). A small store outside React
// (removeWithUndo, used by ./DeleteItemButton and ./EditItemQuantityButton) read with useSyncExternalStore;
// ./CartSets CartItems hides the pending lines and draws the rows where the lines were (before the line that
// followed). Uses the ecommerce plugin's useCart and lucide icons.
'use client'

import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { Undo2 } from 'lucide-react'
import React, { useState, useSyncExternalStore } from 'react'

import type { CartItem } from '@/components/Cart'

export type Removed = {
  key: string
  /** The cart line that followed it (the row is drawn before that one); null = it was the last. */
  beforeId: string | null
  product: number
  variant?: number
  quantity: number
  title: string
}

type State = { removed: Removed[]; pending: string[] }

const KEEP_MS = 6000
const EMPTY: State = { removed: [], pending: [] }
let state: State = EMPTY
const listeners = new Set<() => void>()
const update = (next: State) => {
  state = next
  listeners.forEach((l) => l())
}
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

const drop = (key: string) =>
  update({ ...state, removed: state.removed.filter((r) => r.key !== key) })

const idOf = (v: unknown) =>
  v && typeof v === 'object' ? (v as { id: number }).id : (v as number | undefined)

/**
 * Removes a line with «Повернути»: the line is hidden at once, `remove` runs, then the row appears (or, if the
 * removal failed, the line shows again).
 */
export async function removeWithUndo(
  item: CartItem,
  items: CartItem[] | null | undefined,
  remove: () => Promise<unknown>,
) {
  const id = String(item.id)
  const product = idOf(item.product)
  const list = items ?? []
  const at = list.findIndex((i) => String(i.id) === id)
  const next = at >= 0 ? list[at + 1] : undefined
  update({ ...state, pending: [...state.pending, id] })
  try {
    await remove()
  } catch {
    update({ ...state, pending: state.pending.filter((p) => p !== id) })
    return
  }
  const row: Removed | null = product
    ? {
        key: `${id}-${Date.now()}`,
        beforeId: next?.id ? String(next.id) : null,
        product,
        variant: idOf(item.variant),
        quantity: item.quantity,
        title: item.product && typeof item.product === 'object' ? item.product.title : 'Товар',
      }
    : null
  update({
    removed: row ? [...state.removed, row] : state.removed,
    pending: state.pending.filter((p) => p !== id),
  })
  if (row) window.setTimeout(() => drop(row.key), KEEP_MS)
}

/** The lines removed in the last seconds and the ones being removed now (their ids). */
export function useRemovedLines(): State {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => EMPTY,
  )
}

export function RemovedRow({ row }: { row: Removed }) {
  const { addItem } = useCart()
  const [busy, setBusy] = useState(false)
  return (
    <li
      className="flex min-h-14 items-center gap-3 border-b border-border py-2 text-sm text-muted-foreground last:border-b-0"
      data-label=""
    >
      <span className="flex min-w-0 flex-1 items-baseline gap-1">
        <span className="min-w-0 truncate text-heading">{row.title}</span>
        <span className="shrink-0 whitespace-nowrap">— видалено</span>
      </span>
      <button
        className="-mr-3 inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-3 font-medium text-primary transition-colors hover:bg-primary/10 disabled:opacity-50"
        disabled={busy}
        onClick={async () => {
          setBusy(true)
          try {
            await addItem({ product: row.product, variant: row.variant }, row.quantity)
            drop(row.key)
          } finally {
            setBusy(false)
          }
        }}
        type="button"
      >
        <Undo2 aria-hidden className="size-4" />
        Повернути
      </button>
    </li>
  )
}
