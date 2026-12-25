// A small confetti burst for a spin-wheel win: ~110 paper bits in the theme's colours (globals.css --promo-*, --brand*) fly out of an element's
// centre, tumble and fall, drawn on a temporary full-screen <canvas> that doesn't take clicks and removes itself
// after ~2.4 s. No library. The caller skips it for prefers-reduced-motion.

const COLORS = [
  '--promo-glow',
  '--promo-leaf',
  '--promo-gold',
  '--promo-from',
  '--promo-to',
  '--cream',
  '--brand-ink',
]

export function burstConfetti(from: Element | null) {
  if (typeof window === 'undefined') return
  const r = from?.getBoundingClientRect()
  const ox = r ? r.left + r.width / 2 : window.innerWidth / 2
  const oy = r ? r.top + r.height / 2 : window.innerHeight / 2
  // The wheel's centre may be off screen (cut by the edge on desktop): start where it can be seen
  const x0 = Math.min(Math.max(ox, 60), window.innerWidth - 60)
  const y0 = Math.min(Math.max(oy, 60), window.innerHeight - 60)

  const canvas = document.createElement('canvas')
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = window.innerWidth * dpr
  canvas.height = window.innerHeight * dpr
  Object.assign(canvas.style, {
    position: 'fixed',
    inset: '0',
    width: '100vw',
    height: '100vh',
    pointerEvents: 'none',
    zIndex: '90',
  })
  canvas.setAttribute('aria-hidden', 'true')
  document.body.appendChild(canvas)
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas.remove()
  ctx.scale(dpr, dpr)

  const theme = getComputedStyle(document.documentElement)
  const colors = COLORS.map((name) => theme.getPropertyValue(name).trim()).filter(Boolean)
  const bits = Array.from({ length: 110 }, () => {
    const a = Math.random() * Math.PI * 2
    const v = 6 + Math.random() * 10
    return {
      x: x0,
      y: y0,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 6,
      w: 6 + Math.random() * 6,
      h: 3 + Math.random() * 5,
      r: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.4,
      c: colors[(Math.random() * colors.length) | 0],
    }
  })

  const start = performance.now()
  const frame = (now: number) => {
    const t = now - start
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)
    ctx.globalAlpha = Math.max(0, 1 - Math.max(0, t - 1600) / 800)
    for (const b of bits) {
      b.vx *= 0.985
      b.vy = b.vy * 0.985 + 0.32
      b.x += b.vx
      b.y += b.vy
      b.r += b.vr
      ctx.save()
      ctx.translate(b.x, b.y)
      ctx.rotate(b.r)
      ctx.scale(1, Math.cos(b.r * 2))
      ctx.fillStyle = b.c
      ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h)
      ctx.restore()
    }
    if (t < 2400) requestAnimationFrame(frame)
    else canvas.remove()
  }
  requestAnimationFrame(frame)
}
