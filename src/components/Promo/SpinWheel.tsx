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
'use client'

import { Gift, ShoppingBag, X } from 'lucide-react'
import { usePathname } from 'next/navigation'
import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'

import { openCartDrawer } from '@/components/Cart/cartDrawer'
import { DISCOUNT_EVENT, readDiscountCode, saveDiscountCode } from '@/lib/discount'
import type { Promo } from '@/payload-types'
import { cn } from '@/utilities/cn'

import { burstConfetti } from './confetti'
import { CodeChip } from './PopupDialog'
import { BLOCKED_PATHS, store, usePopupTrigger, WHEEL_CODE_KEY } from './usePopupTrigger'
import './wheel.css'

type Props = { settings: NonNullable<Promo['wheel']> }
type Result = { index: number; code: string; label: string; empty: boolean; already: boolean }

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/
const PRIZE_KEY = 'bh-wheel-prize'
const OPENED_KEY = 'bh-wheel-opened'
const HIDDEN_KEY = 'bh-wheel-launcher-hidden'
const HIDE_DAYS = 7
const SPIN_MS = 5200

const still = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
const desktop = () => window.matchMedia('(min-width: 1024px)').matches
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

// ── The side panel ─────────────────────────────────────────────────────────────────────────────────────────

type PanelProps = {
  settings: Props['settings']
  result: Result | null
  onResult: (r: Result) => void
  onClose: () => void
  onDismiss: () => void
}

const WheelPanel = React.forwardRef<HTMLDivElement, PanelProps>(function WheelPanel(
  { settings, result, onResult, onClose, onDismiss },
  ref,
) {
  const segments = settings.segments ?? []
  const n = segments.length
  const step = 360 / n
  const titleId = useId()
  const [spinning, setSpinning] = useState(false)
  const [error, setError] = useState('')
  const spin = useRef<HTMLDivElement>(null)
  const pointer = useRef<HTMLSpanElement>(null)
  const angle = useRef(0)
  // One layout at a time (the refs point at the visible wheel): the side panel from 1024 px, the bottom sheet below
  const [wide, setWide] = useState(() => desktop())
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)')
    const on = () => setWide(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])

  // After a win the wheel rests at the prize
  useEffect(() => {
    if (!result || !spin.current) return
    const p = wide ? 90 : 0
    angle.current = p - (result.index * step + step / 2)
    spin.current.style.transform = `rotate(${angle.current}deg)`
    // eslint-disable-next-line react-hooks/exhaustive-deps -- for a result restored from storage, and on a layout switch
  }, [wide])

  const stops = segments.map((s, i) => `${s.color || '#6a9a5f'} ${i * step}deg ${(i + 1) * step}deg`).join(', ')

  async function turnTo(index: number) {
    const el = spin.current
    if (!el) return
    // The pointer sits on the right of the wheel on desktop (90°), on top on phones (0°)
    const p = wide ? 90 : 0
    const from = angle.current
    const mid = index * step + step / 2
    const to = from + 360 * 7 + ((((p - mid - from) % 360) + 360) % 360)
    angle.current = to
    if (still()) {
      el.style.transform = `rotate(${to}deg)`
      return
    }
    const anim = el.animate([{ transform: `rotate(${from}deg)` }, { transform: `rotate(${to}deg)` }], {
      duration: SPIN_MS,
      easing: 'cubic-bezier(0.12, 0.62, 0.08, 1)',
      fill: 'forwards',
    })
    // The pointer flicks every time a peg passes it
    let last = Math.floor((from - p) / step)
    const tick = () => {
      const progress = anim.effect?.getComputedTiming().progress
      if (progress == null || anim.playState === 'finished') return
      const now = from + (to - from) * progress
      const seg = Math.floor((now - p) / step)
      if (seg !== last) {
        last = seg
        pointer.current?.animate(
          [{ transform: 'rotate(0deg)' }, { transform: 'rotate(-24deg)' }, { transform: 'rotate(0deg)' }],
          { duration: 150, easing: 'ease-out' },
        )
      }
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
    await anim.finished
    el.style.transform = `rotate(${to}deg)`
    anim.cancel()
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const input = e.currentTarget.elements.namedItem('email') as HTMLInputElement
    const email = input.value.trim()
    if (!EMAIL.test(email)) {
      setError('Вкажіть правильний email')
      input.focus()
      return
    }
    setError('')
    setSpinning(true)
    try {
      const res = await fetch('/next/spin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      const data = (await res.json()) as Result & { error?: string }
      if (!res.ok || data.error) throw new Error(data.error || 'Колесо зараз не крутиться. Спробуйте за хвилину.')
      if (!data.already) await turnTo(data.index)
      onResult(data)
      if (!data.empty && !still()) burstConfetti(pointer.current)
    } catch (err) {
      setError((err as Error).message || 'Колесо зараз не крутиться. Спробуйте за хвилину.')
    } finally {
      setSpinning(false)
    }
  }

  const wheel = (side: 'right' | 'top') => (
    <div className="bh-wheel__stage" aria-hidden>
      <div className="absolute inset-0" ref={spin}>
        <div className="bh-wheel__disc" style={{ background: `conic-gradient(${stops})` }}>
          {segments.map((s, i) => (
            <span className="bh-wheel__sep" key={`s${i}`} style={{ '--i': i, '--n': n } as React.CSSProperties} />
          ))}
          {segments.map((s, i) => {
            const a = ((i * 2 + 1) * 180) / n - 90
            return (
              <span
                className={cn('bh-wheel__label', a > 90 && a < 270 && 'bh-wheel__label--flip')}
                key={s.id ?? i}
                style={{ '--i': i, '--n': n, color: s.textColor || '#ffffff' } as React.CSSProperties}
              >
                <span>{s.label}</span>
              </span>
            )
          })}
        </div>
        <div className="bh-wheel__rim">
          {segments.map((s, i) => (
            <span className="bh-wheel__peg" key={`p${i}`} style={{ '--i': i, '--n': n } as React.CSSProperties} />
          ))}
        </div>
      </div>
      <span className="bh-wheel__hub">
        <Gift strokeWidth={2.2} />
      </span>
      {/* Hinged on its outer side, so a passing peg flicks the tip */}
      <span
        className={cn('bh-wheel__pointer', `bh-wheel__pointer--${side}`)}
        ref={pointer}
        style={{ transformOrigin: side === 'right' ? '100% 50%' : '50% 0%' }}
      >
        <span />
      </span>
    </div>
  )

  const body = (
    <div className="grid gap-3">
      {settings.eyebrow && (
        <p className="text-xs font-bold tracking-[0.1em] text-[#e2b33d] uppercase">{settings.eyebrow}</p>
      )}
      <h2 className="text-[28px] leading-[1.05] text-white lg:text-[clamp(30px,2.6vw,40px)]" id={titleId}>
        {settings.heading}
      </h2>
      {settings.text && <p className="text-[15px] leading-relaxed text-white/75">{settings.text}</p>}

      {result ? (
        <div className="mt-1 grid gap-3" role="status">
          {result.empty ? (
            <p className="text-[17px] leading-normal text-white">
              {result.already ? 'З цим email колесо вже крутили — приз випадає один раз. ' : ''}
              {settings.missText}
            </p>
          ) : (
            <>
              <p className="text-xl text-white">
                Ваш приз: <strong className="text-[#e2b33d]">{result.label}</strong>
              </p>
              <div className="rounded-[16px] bg-[#f5f4ef] p-1.5 text-[#1c2a1d]">
                <CodeChip code={result.code} />
              </div>
              <p className="text-sm text-[#b9d8ad]">
                {result.already ? 'Цей email уже з нами — ось ваш приз. ' : ''}
                Код застосовано до кошика — знижка буде при оформленні.
                {result.code.includes('-') && ' Код особистий: діє 14 днів і лише з цим email.'}
              </p>
            </>
          )}
          <div className="flex flex-col gap-2 sm:flex-row">
            {!result.empty && (
              <button
                className="inline-flex h-12 items-center justify-center gap-2 rounded-[var(--radius)] bg-[#f5f4ef] px-5 font-semibold text-[#1c2a1d] transition-colors hover:bg-white sm:flex-1"
                onClick={() => {
                  onClose()
                  openCartDrawer()
                }}
                type="button"
              >
                <ShoppingBag aria-hidden className="size-4" />
                До кошика
              </button>
            )}
            <button
              className="inline-flex h-12 items-center justify-center rounded-[var(--radius)] border border-white/25 px-5 font-medium text-white transition-colors hover:border-white/60 sm:flex-1"
              onClick={onClose}
              type="button"
            >
              До покупок
            </button>
          </div>
        </div>
      ) : (
        <form className="mt-1 grid gap-2.5" noValidate onSubmit={onSubmit}>
          <input
            aria-describedby={`${titleId}-msg`}
            aria-invalid={!!error}
            aria-label="Email"
            aria-required
            autoComplete="email"
            className="h-12 rounded-[var(--radius)] border border-white/15 bg-white px-4 text-[#1c2a1d] placeholder:text-[#5c685a] focus:border-[#e2b33d] focus:ring-2 focus:ring-[#e2b33d]/50 focus:outline-none aria-invalid:border-[#e07a7c]"
            disabled={spinning}
            inputMode="email"
            name="email"
            placeholder="Ваш email"
            required
            type="email"
          />
          <button
            aria-busy={spinning}
            className="h-[52px] rounded-[var(--radius)] bg-gradient-to-r from-[#e07a3a] to-[#bc4749] px-6 font-bold tracking-[0.05em] text-white uppercase shadow-[0_12px_28px_-8px_rgb(188_71_73/0.6)] transition-[filter] hover:brightness-110 disabled:opacity-80"
            disabled={spinning}
            type="submit"
          >
            {spinning ? 'Крутимо…' : settings.buttonLabel || 'Крутити колесо'}
          </button>
          {/* The error takes the note's place (one grid cell): nothing below moves. */}
          <div className="grid text-xs leading-5" id={`${titleId}-msg`}>
            <p className={error ? 'invisible [grid-area:1/1]' : '[grid-area:1/1] text-white/55'}>{settings.note}</p>
            <p className="text-sm text-[#f3a9aa] [grid-area:1/1]" role="alert">
              {error}
            </p>
          </div>
        </form>
      )}
      {!result && (
        /* «Later» folds it into the gift button; «never» hides the button too (for 7 days) */
        <div className="mt-1 flex flex-col items-start gap-1.5 text-sm">
          <button
            className="text-white/70 underline-offset-4 transition-colors hover:text-white hover:underline"
            disabled={spinning}
            onClick={onClose}
            type="button"
          >
            Не зараз — крутну пізніше
          </button>
          <button
            className="text-[13px] text-white/45 underline-offset-4 transition-colors hover:text-white hover:underline"
            disabled={spinning}
            onClick={onDismiss}
            type="button"
          >
            Більше не показувати
          </button>
        </div>
      )}
    </div>
  )

  return (
    <div
      aria-labelledby={titleId}
      aria-modal="false"
      className={cn(
        'fixed z-[70] overflow-hidden bg-[#1c2a1d] text-white shadow-[0_30px_80px_-20px_rgb(0_0_0/0.6)] outline-none',
        'bg-[radial-gradient(120%_80%_at_0%_50%,rgb(74_138_66/0.45),transparent_60%),radial-gradient(60%_50%_at_100%_0%,rgb(226_179_61/0.12),transparent_70%)]',
        // Phone: a bottom sheet; desktop: a panel on the left, full height
        'inset-x-0 bottom-0 max-h-[92dvh] rounded-t-[26px] lg:inset-x-auto lg:top-0 lg:left-0 lg:max-h-none lg:w-[min(780px,62vw)] lg:rounded-t-none lg:rounded-r-[32px]',
      )}
      data-state="open"
      ref={ref}
      role="dialog"
      tabIndex={-1}
    >
      <button
        aria-label="Закрити"
        className="absolute top-3 right-3 z-10 grid size-10 place-items-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-[#e2b33d] focus-visible:outline-none"
        onClick={onClose}
        type="button"
      >
        <X className="size-5" strokeWidth={1.8} />
      </button>

      {wide ? (
        /* Desktop: the wheel cut by the screen's left edge, the form on the right */
        <div className="flex h-full items-center">
          <div className="relative h-full w-[43%] shrink-0">
            <div className="absolute top-1/2 right-[34px] w-[min(640px,86vh)] -translate-y-1/2">{wheel('right')}</div>
          </div>
          <div className="max-h-full overflow-y-auto py-10 pr-12 pl-16">{body}</div>
        </div>
      ) : (
        /* Phone: the wheel's top half peeks above the form */
        <div className="max-h-[92dvh] overflow-y-auto overscroll-contain">
          <div aria-hidden className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-white/25" />
          <div className="relative mx-auto h-[min(52vw,220px)] w-[min(88vw,400px)] overflow-hidden pt-7">
            <div className="px-[3.5%]">{wheel('top')}</div>
          </div>
          <div className="relative -mt-3 rounded-t-[22px] bg-[#223423] px-5 pt-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[0_-14px_30px_-12px_rgb(0_0_0/0.5)]">
            {body}
          </div>
        </div>
      )}
    </div>
  )
})

// ── The gift button on the left edge ───────────────────────────────────────────────────────────────────────

type LauncherProps = {
  badge: boolean
  prize: Result | null
  onOpen: () => void
}

const Launcher = React.forwardRef<HTMLButtonElement, LauncherProps>(function Launcher(
  { badge, prize, onOpen },
  ref,
) {
  const box = useRef<HTMLDivElement>(null)
  const icon = useRef<HTMLSpanElement>(null)
  // Slides in from the edge, then a small wiggle every ~9 s (not while hovered, not for reduced motion)
  useEffect(() => {
    if (still()) return
    box.current?.animate([{ transform: 'translateX(-120%)' }, { transform: 'none' }], {
      duration: 500,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    })
    if (prize) return
    const t = window.setInterval(() => {
      if (box.current?.matches(':hover, :focus-within')) return
      icon.current?.animate(
        [
          { rotate: '0deg' },
          { rotate: '-16deg' },
          { rotate: '13deg' },
          { rotate: '-9deg' },
          { rotate: '5deg' },
          { rotate: '0deg' },
        ],
        { duration: 800, easing: 'ease-in-out' },
      )
    }, 9000)
    return () => window.clearInterval(t)
  }, [prize])

  return (
    <div className="group/l fixed top-[58%] left-0 z-[60] flex items-center lg:top-1/2" ref={box}>
      <button
        aria-label={prize ? `Ваш приз ${prize.label}: показати код` : 'Крутнути колесо фортуни'}
        className={cn(
          'relative flex items-center gap-2 text-white shadow-[0_10px_26px_-8px_rgb(188_71_73/0.65)] transition-[padding,filter] hover:brightness-110',
          prize
            ? 'h-11 rounded-r-full bg-[#1c2a1d] pr-3.5 pl-3 text-sm font-semibold ring-2 ring-[#e2b33d]/70 sm:h-12 sm:pr-4'
            : 'size-12 justify-center rounded-r-full bg-gradient-to-br from-[#e07a3a] to-[#bc4749] lg:size-14',
        )}
        onClick={onOpen}
        ref={ref}
        type="button"
      >
        <span className="grid place-items-center" ref={icon}>
          <Gift className={prize ? 'size-5 text-[#e2b33d]' : 'size-6 lg:size-7'} strokeWidth={2} />
        </span>
        {prize && (
          <span className="leading-tight">
            <span className="max-sm:sr-only">Ваш код </span>
            <span className="text-[#e2b33d]">{prize.label}</span>
          </span>
        )}
        {badge && !prize && (
          <span className="absolute -top-1 -right-1 grid size-5 place-items-center rounded-full bg-[#1c2a1d] text-[11px] font-bold ring-2 ring-white">
            1
          </span>
        )}
      </button>
      {/* What it is, on hover / focus (desktop) */}
      {!prize && (
        <span className="pointer-events-none ml-2 hidden -translate-x-1 rounded-full bg-[#1c2a1d] px-3 py-1.5 text-sm font-medium whitespace-nowrap text-white opacity-0 shadow-lg transition-[opacity,translate] duration-200 group-focus-within/l:translate-x-0 group-focus-within/l:opacity-100 group-hover/l:translate-x-0 group-hover/l:opacity-100 [@media(hover:hover)]:block">
          Крутнути колесо
        </span>
      )}
    </div>
  )
})
