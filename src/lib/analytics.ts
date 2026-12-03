// Interest events from the storefront (browser): track('view', productId) etc. Each event counts once per visitor
// session (sessionStorage «bh-seen»), and the first product view / cart add of a session also counts on the store
// funnel (anyView / anyCart). Events are batched for a moment and sent with navigator.sendBeacon to /next/track.
// No personal data, no cookies. Plain TypeScript, browser only.
type Type = 'visit' | 'view' | 'wishlist' | 'cart' | 'checkout'

const queue: { type: string; product?: number }[] = []
let timer: number | null = null

function seen(id: string) {
  try {
    const s = new Set<string>(JSON.parse(sessionStorage.getItem('bh-seen') || '[]'))
    if (s.has(id)) return true
    s.add(id)
    sessionStorage.setItem('bh-seen', JSON.stringify([...s].slice(-300)))
    return false
  } catch {
    return false
  }
}

function flush() {
  timer = null
  if (!queue.length) return
  const body = JSON.stringify({ events: queue.splice(0, 20) })
  try {
    if (!navigator.sendBeacon?.('/next/track', new Blob([body], { type: 'application/json' }))) {
      void fetch('/next/track', { method: 'POST', body, keepalive: true, headers: { 'Content-Type': 'application/json' } })
    }
  } catch {
    // not counted
  }
}

export function track(type: Type, product?: number | null) {
  if (typeof window === 'undefined') return
  if (seen(`${type}:${product ?? ''}`)) return
  queue.push({ type, ...(product ? { product } : {}) })
  if (type === 'view' && !seen('anyView')) queue.push({ type: 'anyView' })
  if (type === 'cart' && !seen('anyCart')) queue.push({ type: 'anyCart' })
  if (!timer) timer = window.setTimeout(flush, 800)
}
