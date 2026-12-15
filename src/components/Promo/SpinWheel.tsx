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
// Stored values are read through utilities/useBrowser, the cart's code through lib/useDiscountCode.
// Parts: ./WheelPanel (the panel, the wheel and the spin), ./Launcher (the gift button), ./wheelMedia.
'use client'

import { usePathname } from 'next/navigation'
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'

import { saveDiscountCode } from '@/lib/discount'
import { useDiscountCode } from '@/lib/useDiscountCode'
import type { Promo } from '@/payload-types'
import { useMounted, useStored, writeStored } from '@/utilities/useBrowser'

import { Launcher } from './Launcher'
import { AUTO_BLOCKED, store, usePopupTrigger, WHEEL_CODE_KEY } from './usePopupTrigger'
import { desktop, still, type WheelResult } from './wheelMedia'
import { WheelPanel } from './WheelPanel'
import './wheel.css'

type Props = { settings: NonNullable<Promo['wheel']> }
type Result = WheelResult

const PRIZE_KEY = 'bh-wheel-prize'
const OPENED_KEY = 'bh-wheel-opened'
const HIDDEN_KEY = 'bh-wheel-launcher-hidden'
const HIDE_DAYS = 7

const parsePrize = (raw: string | null): Result | null => {
  try {
    return JSON.parse(raw || 'null')
  } catch {
    return null
  }
}

export function SpinWheel({ settings }: Props) {
  const segments = settings.segments ?? []
  const enabled = !!settings.enabled && segments.length > 1
  const pathname = usePathname()
  const [won, setWon] = useState(() =>
    typeof window === 'undefined' ? null : store.get(WHEEL_CODE_KEY),
  )
  const { open, setOpen, close } = usePopupTrigger('wheel', settings.triggers ?? {}, enabled, !!won)

  // What this browser remembers (read after hydration; utilities/useBrowser keeps it in memory when storage is blocked)
  const mounted = useMounted()
  const prizeRaw = useStored(PRIZE_KEY)
  const result = useMemo(() => parsePrize(prizeRaw), [prizeRaw])
  const cartCode = useDiscountCode()
  const openedStored = useStored(OPENED_KEY)
  const opened = !mounted || !!openedStored
  const hiddenAt = Number(useStored(HIDDEN_KEY) || 0)
  // The page's clock for «hidden for 7 days» (read once; «Більше не показувати» stores a later time anyway)
  const [now] = useState(Date.now)

  // The panel stays in the DOM while it slides out (it appears with `open`, adjusted while rendering)
  const [present, setPresent] = useState(false)
  const [wasOpen, setWasOpen] = useState(false)
  if (wasOpen !== open) {
    setWasOpen(open)
    if (open) setPresent(true)
  }
  const panel = useRef<HTMLDivElement>(null)
  const launcher = useRef<HTMLButtonElement>(null)
  const returnFocus = useRef<HTMLElement | null>(null)
  // Before the panel takes the focus (the layout effect below): where to give it back, and «opened» remembered
  useLayoutEffect(() => {
    if (!open) return
    returnFocus.current = document.activeElement as HTMLElement | null
    writeStored(OPENED_KEY, '1')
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

  const refocus = useRef(false)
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
      if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('dialog[open]'))
        hide()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [present, hide])

  if (!enabled) return null

  // The gift button: not on checkout, product or set builder pages, not after a miss, not while hidden, and with a prize only while its code is in the cart
  const prizeLive =
    !!result && !result.empty && !!result.code && cartCode === result.code.toUpperCase()
  const showLauncher =
    mounted &&
    settings.launcher !== false &&
    !present &&
    !AUTO_BLOCKED.some((p) => pathname.startsWith(p)) &&
    now - hiddenAt > HIDE_DAYS * 864e5 &&
    (won ? prizeLive : true)

  return (
    <>
      {present && (
        <WheelPanel
          onClose={hide}
          onDismiss={() => {
            writeStored(HIDDEN_KEY, String(Date.now()))
            hide()
          }}
          onResult={(r) => {
            store.set(WHEEL_CODE_KEY, r.code || '-')
            writeStored(PRIZE_KEY, JSON.stringify(r))
            if (!r.empty && r.code) saveDiscountCode(r.code)
            setWon(r.code || '-')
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
