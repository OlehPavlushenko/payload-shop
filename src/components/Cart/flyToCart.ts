// «Fly to cart»: after «У кошик» the product photo shrinks and flies from the clicked button to the cart button
// that is on screen (marked data-cart-button: the header's, or the compact menu row's once the header slid up; on
// phones a hidden header is brought back first, Header/StickyHeader SHOW_HEADER_EVENT), then the cart counter bumps. A fixed-position clone animated with the Web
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
  document.addEventListener(
    'keydown',
    (e) => (e.key === 'Enter' || e.key === ' ') && remember(e),
    true,
  )
}

function visibleCartButton(): HTMLElement | null {
  const all = [...document.querySelectorAll<HTMLElement>('[data-cart-button]')]
  return (
    all.find((el) => {
      const r = el.getBoundingClientRect()
      return r.width > 0 && r.height > 0 && r.top >= 0 && r.bottom <= window.innerHeight
    }) ?? null
  )
}

/** The cart on screen; if the header has slid away, ask for it back and wait for its slide (300 ms). */
async function cartOnScreen(): Promise<HTMLElement | null> {
  const now = visibleCartButton()
  if (now) return now
  window.dispatchEvent(new Event('bh:show-header'))
  await new Promise((r) => setTimeout(r, 320))
  return visibleCartButton()
}

export async function flyToCart(image?: string | null): Promise<void> {
  if (typeof window === 'undefined') return
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const from = lastPress && Date.now() - lastPress.at < 15_000 ? lastPress.rect : null
  if (!from || !from.width) return
  const cart = await cartOnScreen()
  if (!cart) return

  const to = cart.getBoundingClientRect()
  const tx = to.left + to.width / 2
  const ty = to.top + to.height / 2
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
    background: image
      ? `#e7f0e4 center / cover no-repeat url("${image.replace(/"/g, '%22')}")`
      : 'var(--primary)',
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
      {
        transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 80}px) scale(0.7)`,
        opacity: 1,
        offset: 0.5,
      },
      { transform: `translate(${dx}px, ${dy}px) scale(0.18)`, opacity: 0.6 },
    ],
    { duration: DURATION, easing: 'cubic-bezier(.45,0,.25,1)' },
  )

  return flight.finished
    .catch(() => undefined)
    .then(() => {
      el.remove()
      const badge = cart.querySelector<HTMLElement>('[data-cart-badge]') ?? cart
      badge.animate(
        [{ transform: 'scale(1)' }, { transform: 'scale(1.45)' }, { transform: 'scale(1)' }],
        { duration: 380, easing: 'ease-out' },
      )
    })
}
