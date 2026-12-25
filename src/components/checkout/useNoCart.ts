// True when there is no cart to wait for. The ecommerce plugin leaves `cart` undefined both while it loads and when the
// visitor never had one, so the checkout opened from a link stayed blank forever. No cart: nothing saved on the device
// (the plugin's localStorage key «cart») and nobody signed in; else nothing came within WAIT_MS (a deleted cart, a
// signed-in buyer without one). A cart that still arrives later replaces the empty page. Used by ./CheckoutPage.
import { useEffect, useState, useSyncExternalStore } from 'react'

const WAIT_MS = 8000
const subscribe = () => () => {}
const saved = () => {
  try {
    return !!localStorage.getItem('cart')
  } catch {
    return false
  }
}

export function useNoCart(cart: unknown, user: object | null | undefined): boolean {
  const hasSaved = useSyncExternalStore(subscribe, saved, () => true)
  const [late, setLate] = useState(false)
  const waiting = cart === undefined
  useEffect(() => {
    if (!waiting) return
    const t = setTimeout(() => setLate(true), WAIT_MS)
    return () => clearTimeout(t)
  }, [waiting])
  return waiting && ((user === null && !hasSaved) || late)
}
