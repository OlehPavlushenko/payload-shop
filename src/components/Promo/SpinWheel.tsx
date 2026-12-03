// «Крути й вигравай» — the spin wheel as a side panel that doesn't take the site away (the theme's bh-spin-wheel,
// reworked): on desktop a dark green panel slides in from the left with a big wheel cut by the screen edge and the
// pointer on its right, the form beside it; on phones a bottom sheet with the wheel's top half peeking above the
// form. Non-modal: the page behind scrolls and clicks; Esc / «Не зараз» / ✕ slide it away (focus goes back).
// Closed, it folds into a gift button on the left edge (a «1» until first opened, a gentle wiggle now and then,
// «Крутнути колесо» on hover; «Більше не показувати» in the panel hides it for 7 days); after a win the button becomes a chip with the
// prize that reopens the result, while the code is still in the cart; after a miss it goes away. Settings in the
// Promo global (wheel: texts, triggers, `launcher`, segments).
// The spin: «Крутити» → POST /next/spin decides the prize on the server; the disc (Web Animations) turns ~5 s and
// stops with that segment at the pointer, which ticks against the pegs on the way; a win bursts confetti (./confetti).
// The prize: its code as a dashed chip, saved for the cart (saveDiscountCode) — «До кошика» opens the cart drawer.
// Remembered: `bh-wheel-code` (code or «-»), `bh-wheel-prize`, `bh-wheel-opened`, `bh-wheel-launcher-hidden`.
// Reduced motion: no slides, no spin, no confetti. Auto-open rules: usePopupTrigger. Styles: ./wheel.css.
// Parts: ./WheelPanel (the panel, the wheel and the spin), ./Launcher (the gift button), ./wheelMedia.
'use client'

import { usePathname } from 'next/navigation'
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

import { DISCOUNT_EVENT, readDiscountCode, saveDiscountCode } from '@/lib/discount'
import type { Promo } from '@/payload-types'

import { Launcher } from './Launcher'
import { BLOCKED_PATHS, store, usePopupTrigger, WHEEL_CODE_KEY } from './usePopupTrigger'
import { desktop, still, type WheelResult } from './wheelMedia'
import { WheelPanel } from './WheelPanel'
import './wheel.css'

type Props = { settings: NonNullable<Promo['wheel']> }
type Result = WheelResult

const PRIZE_KEY = 'bh-wheel-prize'
const OPENED_KEY = 'bh-wheel-opened'
const HIDDEN_KEY = 'bh-wheel-launcher-hidden'
const HIDE_DAYS = 7

const readPrize = (): Result | null => {
  try {
    return JSON.parse(store.get(PRIZE_KEY) || 'null')
  } catch {
    return null
  }
}

export function SpinWheel({ settings }: Props) {
  const segments = settings.segments ?? []
  const enabled = !!settings.enabled && segments.length > 1
  const pathname = usePathname()
  const [won, setWon] = useState(() => (typeof window === 'undefined' ? null : store.get(WHEEL_CODE_KEY)))
  const { open, setOpen, close } = usePopupTrigger('wheel', settings.triggers ?? {}, enabled, !!won)

  const [mounted, setMounted] = useState(false)
  const [result, setResult] = useState<Result | null>(null)
  const [cartCode, setCartCode] = useState<string | null>(null)
  const [opened, setOpened] = useState(true)
  const [hiddenAt, setHiddenAt] = useState(0)
  useEffect(() => {
    setMounted(true)
    setResult(readPrize())
    setCartCode(readDiscountCode())
    setOpened(!!store.get(OPENED_KEY))
    setHiddenAt(Number(store.get(HIDDEN_KEY) || 0))
    const onCode = (e: Event) => setCartCode((e as CustomEvent<string | null>).detail)
    window.addEventListener(DISCOUNT_EVENT, onCode)
    return () => window.removeEventListener(DISCOUNT_EVENT, onCode)
  }, [])

  // The panel stays in the DOM while it slides out
  const [present, setPresent] = useState(false)
  const panel = useRef<HTMLDivElement>(null)
  const launcher = useRef<HTMLButtonElement>(null)
  const returnFocus = useRef<HTMLElement | null>(null)
  useEffect(() => {
    if (open) {
      returnFocus.current = document.activeElement as HTMLElement | null
      setPresent(true)
      store.set(OPENED_KEY, '1')
      setOpened(true)
    }
  }, [open])
  useLayoutEffect(() => {
    const el = panel.current
    if (!el || !present || !open) return
    el.focus({ preventScroll: true })
    if (still()) return
    el.animate(
      desktop()
        ? [{ transform: 'translateX(-104%)' }, { transform: 'none' }]
        : [{ transform: 'translateY(104%)' }, { transform: 'none' }],
      { duration: 520, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    )
  }, [present, open])

  const hide = useCallback(() => {
    const el = panel.current
    const done = () => {
      setPresent(false)
      refocus.current = true
    }
    close()
    if (!el || still()) return done()
    const a = el.animate(
      desktop()
        ? [{ transform: 'none' }, { transform: 'translateX(-104%)' }]
        : [{ transform: 'none' }, { transform: 'translateY(104%)' }],
      { duration: 360, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' },
    )
    a.onfinish = done
  }, [close])

  // Focus goes back to the gift button the panel folded into, or to where the visitor was
  const refocus = useRef(false)
  useEffect(() => {
    if (present || !refocus.current) return
    refocus.current = false
    const back = launcher.current ?? returnFocus.current
    back?.focus?.({ preventScroll: true })
  })

  // Esc closes (unless a real modal sits on top of it)
  useEffect(() => {
    if (!present) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('dialog[open]')) hide()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [present, hide])

  if (!enabled) return null

  // The gift button: not on checkout pages, not after a miss, not while hidden, and with a prize only while its code is in the cart
  const prizeLive = !!result && !result.empty && !!result.code && cartCode === result.code.toUpperCase()
  const showLauncher =
    mounted &&
    settings.launcher !== false &&
    !present &&
    !BLOCKED_PATHS.some((p) => pathname.startsWith(p)) &&
    Date.now() - hiddenAt > HIDE_DAYS * 864e5 &&
    (won ? prizeLive : true)

  return (
    <>
      {present && (
        <WheelPanel
          onClose={hide}
          onDismiss={() => {
            store.set(HIDDEN_KEY, String(Date.now()))
            setHiddenAt(Date.now())
            hide()
          }}
          onResult={(r) => {
            store.set(WHEEL_CODE_KEY, r.code || '-')
            store.set(PRIZE_KEY, JSON.stringify(r))
            if (!r.empty) saveDiscountCode(r.code)
            setWon(r.code || '-')
            setResult(r)
          }}
          ref={panel}
          result={result}
          settings={settings}
        />
      )}
      {showLauncher && (
        <Launcher
          badge={!opened}
          onOpen={() => setOpen(true)}
          prize={prizeLive ? result : null}
          ref={launcher}
        />
      )}
    </>
  )
}
