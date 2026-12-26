// The spin wheel's side panel (./SpinWheel shows it): on desktop a dark green panel from the left with a big wheel
// cut by the screen edge and the pointer on its right, the form beside it; on phones a bottom sheet with the wheel's
// top half peeking above the form. «Крутити» → POST /next/spin decides the prize on the server; the disc (Web
// Animations) turns ~5 s and stops with that segment at the pointer, which ticks against the pegs on the way; a win
// bursts confetti (./confetti). The prize: its code as a dashed chip (./PopupDialog CodeChip), «До кошика» opens the
// cart drawer. Texts and segments from the Promo global (wheel). Styles: ./wheel.css. A logged-in buyer: the e-mail field holds
// the account e-mail (read-only); the prize names the address its personal code works with.
'use client'

import { Gift, ShoppingBag, X } from 'lucide-react'
import React, { useEffect, useId, useRef, useState } from 'react'

import { openCartDrawer } from '@/components/Cart/cartDrawer'
import { useAuth } from '@/providers/Auth'
import type { Promo } from '@/payload-types'
import { cn } from '@/utilities/cn'

import { burstConfetti } from './confetti'
import { CodeChip } from './PopupDialog'
import { desktop, still, type WheelResult as Result } from './wheelMedia'

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/
const SPIN_MS = 5200

type PanelProps = {
  settings: NonNullable<Promo['wheel']>
  result: Result | null
  onResult: (r: Result) => void
  onClose: () => void
  onDismiss: () => void
}

/** A dark label (typed as #rrggbb) needs no shadow: it only smudges it on a light segment. */
const isDark = (hex?: string | null) => {
  const [red, green, blue] = (hex?.match(/[\da-f]{2}/gi) ?? ['ff', 'ff', 'ff']).map((x) =>
    parseInt(x, 16),
  )
  return red * 0.3 + green * 0.59 + blue * 0.11 < 140
}

export const WheelPanel = React.forwardRef<HTMLDivElement, PanelProps>(function WheelPanel(
  { settings, result, onResult, onClose, onDismiss },
  ref,
) {
  const segments = settings.segments ?? []
  const n = segments.length
  const step = 360 / n
  const titleId = useId()
  const { user } = useAuth()
  const account = user?.email ?? ''
  const [spinning, setSpinning] = useState(false)
  const [error, setError] = useState('')
  const spin = useRef<HTMLDivElement>(null)
  const pointer = useRef<HTMLSpanElement>(null)
  const angle = useRef(0)
  // The panel keeps the form's height when the result takes its place: nothing jumps after the spin
  const bodyRef = useRef<HTMLDivElement>(null)
  const [keep, setKeep] = useState<number>()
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

  const stops = segments
    .map((s, i) => `${s.color || '#6a9a5f'} ${i * step}deg ${(i + 1) * step}deg`)
    .join(', ')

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
    const anim = el.animate(
      [{ transform: `rotate(${from}deg)` }, { transform: `rotate(${to}deg)` }],
      {
        duration: SPIN_MS,
        easing: 'cubic-bezier(0.12, 0.62, 0.08, 1)',
        fill: 'forwards',
      },
    )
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
          [
            { transform: 'rotate(0deg)' },
            { transform: 'rotate(-24deg)' },
            { transform: 'rotate(0deg)' },
          ],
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
    setKeep(bodyRef.current?.offsetHeight)
    setSpinning(true)
    try {
      const res = await fetch('/next/spin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      const data = (await res.json()) as Result & { error?: string }
      if (!res.ok || data.error)
        throw new Error(data.error || 'Колесо зараз не крутиться. Спробуйте за хвилину.')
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
            <span
              className="bh-wheel__sep"
              key={`s${i}`}
              style={{ '--i': i, '--n': n } as React.CSSProperties}
            />
          ))}
          {segments.map((s, i) => {
            const a = ((i * 2 + 1) * 180) / n - 90
            return (
              <span
                className={cn(
                  'bh-wheel__label',
                  !isDark(s.textColor) && 'bh-wheel__label--light',
                  a > 90 && a < 270 && 'bh-wheel__label--flip',
                  s.label.length <= 11 && 'bh-wheel__label--short',
                )}
                key={s.id ?? i}
                style={
                  { '--i': i, '--n': n, color: s.textColor || '#ffffff' } as React.CSSProperties
                }
              >
                <span>{s.label}</span>
              </span>
            )
          })}
        </div>
        <div className="bh-wheel__rim">
          {segments.map((s, i) => (
            <span
              className="bh-wheel__peg"
              key={`p${i}`}
              style={{ '--i': i, '--n': n } as React.CSSProperties}
            />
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
    <div className="flex flex-col gap-3" ref={bodyRef} style={{ minHeight: keep }}>
      {settings.eyebrow && (
        <p className="text-xs font-bold tracking-[0.1em] text-(--promo-gold) uppercase">
          {settings.eyebrow}
        </p>
      )}
      <h2
        className="text-[28px] leading-[1.05] text-white lg:text-[clamp(30px,2.6vw,40px)]"
        id={titleId}
      >
        {settings.heading}
      </h2>
      {settings.text && !result && (
        <p className="text-[15px] leading-relaxed text-white/75">{settings.text}</p>
      )}

      {result ? (
        <div className="mt-1 flex flex-1 flex-col gap-3" role="status">
          {result.empty ? (
            <p className="text-[17px] leading-normal text-pretty text-white">
              {result.already ? 'З цим email колесо вже крутили — приз випадає один раз. ' : ''}
              {settings.missText}
            </p>
          ) : result.mailed ? (
            <p className="text-[17px] leading-normal text-white">
              З цим email колесо вже крутили: приз —{' '}
              <strong className="text-(--promo-gold)">{result.label}</strong>. Код ми надіслали на{' '}
              <strong className="font-semibold break-all">{result.email}</strong> — перевірте пошту.
            </p>
          ) : (
            <>
              <p className="text-xl text-white">
                Ваш приз: <strong className="text-(--promo-gold)">{result.label}</strong>
              </p>
              <div className="rounded-[16px] bg-(--cream) p-1.5 text-(--ink)">
                <CodeChip code={result.code} />
              </div>
              <p className="text-sm text-(--promo-soft)">
                {result.already ? 'Цей email уже з нами — ось ваш приз. ' : ''}
                Код застосовано до кошика — знижка буде при оформленні.
                {result.code.includes('-') && (
                  <>
                    {' '}
                    Код особистий: діє 14 днів і лише з поштою{' '}
                    <strong className="font-semibold break-all text-white">
                      {result.email || 'яку ви вказали'}
                    </strong>{' '}
                    — вкажіть її при оформленні.
                  </>
                )}
              </p>
            </>
          )}
          <div className="mt-auto flex flex-col gap-2 sm:flex-row">
            {!result.empty && !result.mailed && (
              <button
                className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-(--cream) px-5 font-semibold text-(--ink) transition-colors hover:bg-white sm:flex-1"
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
              className="inline-flex h-12 items-center justify-center rounded-(--btn-radius) border border-white/25 px-5 font-medium text-white transition-colors hover:border-white/60 sm:flex-1"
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
            className="h-12 rounded-lg border border-white/15 bg-white px-4 text-(--ink) placeholder:text-(--ink)/65 focus:border-(--promo-gold) focus:ring-2 focus:ring-(--promo-gold)/50 focus:outline-none aria-invalid:border-[#e07a7c]"
            disabled={spinning}
            inputMode="email"
            name="email"
            placeholder="Ваш email"
            readOnly={!!account}
            required
            type="email"
            {...(account ? { value: account } : {})}
          />
          {account && (
            <p className="-mt-1 text-xs text-white/60">Код привʼяжемо до пошти вашого кабінету.</p>
          )}
          <button
            aria-busy={spinning}
            className="h-13 rounded-lg bg-gradient-to-r from-(--promo-from) to-(--promo-to) px-6 font-bold text-white shadow-[0_12px_28px_-8px_color-mix(in_srgb,var(--promo-to)_60%,transparent)] transition-[filter] hover:brightness-110 disabled:opacity-80"
            disabled={spinning}
            type="submit"
          >
            {spinning ? 'Крутимо…' : settings.buttonLabel || 'Крутити колесо'}
          </button>
          {/* The error takes the note's place (one grid cell): nothing below moves. */}
          <div className="grid text-xs leading-5" id={`${titleId}-msg`}>
            <p className={error ? 'invisible [grid-area:1/1]' : '[grid-area:1/1] text-white/55'}>
              {settings.note}
            </p>
            <p className="text-sm text-[#f3a9aa] [grid-area:1/1]" role="alert">
              {error}
            </p>
          </div>
        </form>
      )}
      {!result && (
        /* «Later» folds it into the gift button; «never» hides the button too (for 7 days) */
        <div className="mt-1 flex flex-col items-start text-sm">
          <button
            className="min-h-8 text-white/80 underline-offset-4 transition-colors hover:text-white hover:underline"
            disabled={spinning}
            onClick={onClose}
            type="button"
          >
            Не зараз — крутну пізніше
          </button>
          <button
            className="min-h-8 text-[13px] text-white/70 underline-offset-4 transition-colors hover:text-white hover:underline"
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
        'fixed z-70 overflow-hidden bg-(--ink) text-white shadow-[0_30px_80px_-20px_rgb(0_0_0/0.6)] outline-none',
        'bg-[radial-gradient(120%_80%_at_0%_50%,color-mix(in_srgb,var(--promo-glow)_45%,transparent),transparent_60%),radial-gradient(60%_50%_at_100%_0%,color-mix(in_srgb,var(--promo-gold)_12%,transparent),transparent_70%)]',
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
        className="absolute top-3 right-3 z-10 grid size-10 place-items-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-(--promo-gold) focus-visible:outline-none"
        onClick={onClose}
        type="button"
      >
        <X className="size-5" strokeWidth={1.8} />
      </button>

      {wide ? (
        /* Desktop: the wheel cut by the screen's left edge, the form on the right */
        <div className="flex h-full items-center">
          <div className="relative h-full w-[43%] shrink-0">
            <div className="absolute top-1/2 right-8.5 w-[min(640px,86vh)] -translate-y-1/2">
              {wheel('right')}
            </div>
          </div>
          <div className="max-h-full overflow-y-auto py-10 pr-12 pl-16">{body}</div>
        </div>
      ) : (
        /* Phone: the wheel's top half peeks above the form (clip, not hidden: a focused field scrolled it up) */
        <div className="max-h-[92dvh] overflow-y-auto overscroll-contain">
          <div aria-hidden className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-white/25" />
          <div className="relative mx-auto h-[min(calc(52vw+16px),236px)] w-[min(88vw,400px)] overflow-clip pt-7">
            <div className="px-[3.5%]">{wheel('top')}</div>
          </div>
          <div className="relative -mt-3 rounded-t-[22px] bg-(--promo-sheet) px-5 pt-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[0_-14px_30px_-12px_rgb(0_0_0/0.5)]">
            {body}
          </div>
        </div>
      )}
    </div>
  )
})
