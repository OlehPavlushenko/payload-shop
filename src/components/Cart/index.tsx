// The header's cart. Until its code arrives (./LoadedCart: the drawer and «Додано до кошика», its own chunk — fetched
// when the browser is idle, on the first press of the button or on a cart event) the header shows the same button with
// the same count (./OpenCart from the cart's quantities), so nothing moves when the real one takes its place. A press,
// «відкрити кошик» or «додано» that came before is replayed once the drawer listens. Uses the ecommerce plugin's
// useCart, next/dynamic, utilities/useIdle.
'use client'

import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import dynamic from 'next/dynamic'
import React, { useCallback, useEffect, useRef, useState } from 'react'

import type { Cart as CartType } from '@/payload-types'
import { useEarlyPress } from '@/utilities/useEarlyPress'
import { useIdle } from '@/utilities/useIdle'

import { CART_ADDED_EVENT, CART_OPEN_EVENT } from './cartDrawer'
import { OpenCartButton } from './OpenCart'

export type CartItem = NonNullable<CartType['items']>[number]

const load = () => import('./LoadedCart').then((m) => m.LoadedCart)
const LoadedCart = dynamic(load, { ssr: false })

export function Cart() {
  const idle = useIdle()
  const [wanted, setWanted] = useState(false)
  const [ready, setReady] = useState(false)
  // Events that came before the drawer listened, replayed once it does
  const pending = useRef<Event[]>([])

  useEffect(() => {
    if (ready) return
    const keep = (e: Event) => {
      pending.current.push(
        e instanceof CustomEvent
          ? new CustomEvent(e.type, { detail: e.detail })
          : new Event(e.type),
      )
      setWanted(true)
    }
    window.addEventListener(CART_OPEN_EVENT, keep)
    window.addEventListener(CART_ADDED_EVENT, keep)
    return () => {
      window.removeEventListener(CART_OPEN_EVENT, keep)
      window.removeEventListener(CART_ADDED_EVENT, keep)
    }
  }, [ready])

  const onReady = useCallback(() => {
    setReady(true)
    const queued = pending.current
    pending.current = []
    // After this render: the stand-in's listeners are gone, the drawer's are on
    setTimeout(() => queued.forEach((e) => window.dispatchEvent(e)), 0)
  }, [])

  // After the listener above: a press the page couldn't answer yet opens the drawer now
  useEarlyPress('cart', () => window.dispatchEvent(new Event(CART_OPEN_EVENT)))

  const mount = idle || wanted
  return (
    <>
      {!ready && <StandInButton onPress={() => window.dispatchEvent(new Event(CART_OPEN_EVENT))} />}
      {mount && <LoadedCart onReady={onReady} />}
    </>
  )
}

// The header button as the drawer draws it (same count), shown until the drawer is here
function StandInButton({ onPress }: { onPress: () => void }) {
  const items = (useCart().cart as CartType | undefined)?.items ?? []
  const quantity = items.reduce((sum, item) => sum + (item.quantity || 0), 0)
  return (
    <OpenCartButton
      onClick={onPress}
      onPointerDown={() => void load()}
      quantity={quantity || undefined}
    />
  )
}
