// The header's cart once its code is here: the drawer (the CartDrawer slot, ./CartModal by default — it draws the header
// button too) and the «Додано до кошика» window (./CartAddedDialog). Loaded on demand by ./index; `onReady` runs after
// both are mounted (before paint); the replayed events go out a moment later, when their listeners are on.
'use client'

import React, { useLayoutEffect } from 'react'

import { CartModal } from '@/themes/active/CartDrawer'

import { CartAddedDialog } from './CartAddedDialog'

export function LoadedCart({ onReady }: { onReady: () => void }) {
  // Before paint, so the stand-in button and the drawer's own one never show together
  useLayoutEffect(() => onReady(), [onReady])
  return (
    <>
      <CartModal />
      <CartAddedDialog />
    </>
  )
}
