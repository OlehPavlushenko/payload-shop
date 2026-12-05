// Section wrapper that gently shows its content when it scrolls into view: it rises 24px and fades in once.
// Only sections that start below the first screen are hidden (on mount, so the server HTML and the first
// screen stay as they are); prefers-reduced-motion and browsers without IntersectionObserver get no effect.
// `off`: no effect (a block riding on the one above, like the stories row on the hero: while animating it would
// paint under the hero's photo). Transform/opacity only, so the layout never moves. Uses the Web Animations API (nothing in the CSS build).
'use client'

import React from 'react'

type Props = React.HTMLAttributes<HTMLDivElement> & { 'data-section'?: string; off?: boolean }

export function Reveal({ children, off, ...rest }: Props) {
  const ref = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    const el = ref.current
    if (off || !el || typeof IntersectionObserver === 'undefined') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    if (el.getBoundingClientRect().top < window.innerHeight * 0.92) return
    el.style.opacity = '0'
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return
        io.disconnect()
        const a = el.animate(
          [
            { opacity: 0, transform: 'translateY(24px)' },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 700, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
        )
        el.style.opacity = ''
        a.onfinish = () => a.cancel()
      },
      { rootMargin: '0px 0px -10% 0px', threshold: 0.05 },
    )
    io.observe(el)
    return () => {
      io.disconnect()
      el.style.opacity = ''
    }
  }, [off])
  return (
    <div ref={ref} {...rest}>
      {children}
    </div>
  )
}
