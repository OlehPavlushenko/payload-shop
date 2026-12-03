// «Fly to cart»: after «У кошик» the product photo shrinks and flies from the clicked button to the header's cart
// button (marked data-cart-button), then the cart counter bumps. A fixed-position clone animated with the Web
// Animations API (no layout work, nothing on the page moves); skipped for prefers-reduced-motion. Resolves when the
// flight is over, so «Додано до кошика» can open after it. Browser-only; no libraries.

const DURATION = 620

// Where the visitor last pressed a button (adding to the cart takes a moment and the button may lose focus)
let lastPress: { rect: DOMRect; at: number } | null = null
if (typeof window !== 'undefined') {
  const remember = (e: Event) => {
    const b = (e.target as HTMLElement | null)?.closest?.('button')
    if (b) lastPress = { rect: b.getBoundingClientRect(), at: Date.now() }
  }
  document.addEventListener('pointerdown', remember, true)
  document.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && remember(e), true)
}

function visibleCartButton(): HTMLElement | null {
  const all = [...document.querySelectorAll<HTMLElement>('[data-cart-button]')]
  return all.find((el) => {
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0
  }) ?? null
}

export function flyToCart(image?: string | null): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve()
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return Promise.resolve()
  const from = lastPress && Date.now() - lastPress.at < 15_000 ? lastPress.rect : null
  const cart = visibleCartButton()
  if (!from || !from.width || !cart) return Promise.resolve()

  // The header may have slid away (sticky header hidden on scroll): aim at the top-right corner then
  const to = cart.getBoundingClientRect()
  const tx = to.top < 0 ? window.innerWidth - 40 : to.left + to.width / 2
  const ty = to.top < 0 ? 24 : to.top + to.height / 2
  const size = 72
  const sx = from.left + from.width / 2 - size / 2
  const sy = from.top + from.height / 2 - size / 2

  const el = document.createElement('div')
  el.setAttribute('aria-hidden', 'true')
  Object.assign(el.style, {
    position: 'fixed',
    left: `${sx}px`,
    top: `${sy}px`,
    width: `${size}px`,
    height: `${size}px`,
    borderRadius: '14px',
    background: image ? `#e7f0e4 center / cover no-repeat url("${image.replace(/"/g, '%22')}")` : 'var(--primary, #4a8a42)',
    boxShadow: '0 12px 30px -10px rgb(0 0 0 / 0.35)',
    zIndex: '9999',
    pointerEvents: 'none',
  })
  document.body.appendChild(el)

  const dx = tx - (sx + size / 2)
  const dy = ty - (sy + size / 2)
  // An arc: up a little first, then down into the cart
  const flight = el.animate(
    [
      { transform: 'translate(0, 0) scale(1)', opacity: 1 },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 80}px) scale(0.7)`, opacity: 1, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.18)`, opacity: 0.6 },
    ],
    { duration: DURATION, easing: 'cubic-bezier(.45,0,.25,1)' },
  )

  return flight.finished
    .catch(() => undefined)
    .then(() => {
      el.remove()
      const badge = cart.querySelector<HTMLElement>('[data-cart-badge]') ?? cart
      badge.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.45)' }, { transform: 'scale(1)' }], { duration: 380, easing: 'ease-out' })
    })
}
