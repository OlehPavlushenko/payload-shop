// «Оплата частинами» on the product page, in the quiet line under the price: «від 133 ₴/міс» with small outlined
// marks of the shop's banks (features/words installmentBanks; monochrome, so the first screen keeps one accent colour),
// and a small calculator in a popover (months 2…max, the monthly sum and the total, no interest for the demo,
// «Умови залежать від банку»). Informational only for now — the bank integration is a later step (docs/ROADMAP.md).
// Settings from CheckoutSettings.installments (useInstallments: on/off, max months, from what sum). The popover
// floats over the page (nothing moves), closes on Esc or a click outside. Client component; formatUAH.
'use client'

import { ChevronDown } from 'lucide-react'
import React, { useEffect, useId, useRef, useState } from 'react'

import { words } from '@/features/words'
import { formatUAH } from '@/lib/currency'
import { useInstallments } from '@/providers/ShopSettings'
import { cn } from '@/utilities/cn'

const STEPS = [2, 3, 4, 5, 6, 8, 10, 12, 18, 24]

function Marks() {
  return (
    <span aria-hidden className="inline-flex items-center gap-1">
      {words.installmentBanks.map((bank) => (
        <span
          className="rounded-[5px] border border-heading/25 px-1.5 py-0.75 text-[10px] leading-none font-bold text-heading"
          key={bank}
        >
          {bank}
        </span>
      ))}
    </span>
  )
}

/** price in kopecks */
export function Installments({ price, className }: { price?: number | null; className?: string }) {
  const s = useInstallments()
  const [open, setOpen] = useState(false)
  const months = s ? STEPS.filter((m) => m <= s.maxMonths) : []
  const [n, setN] = useState<number | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const id = useId()

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  // Below the minimum sum or switched off: nothing (decided by the price, not by loading — no jump)
  if (!s || !price || price / 100 < s.minSum || !months.length) return null
  const max = months[months.length - 1]
  const chosen = n ?? max
  const monthly = (k: number) => Math.ceil(price / k / 100) * 100

  return (
    <div className={cn('relative', className)} ref={box}>
      <button
        aria-controls={id}
        aria-expanded={open}
        className="inline-flex items-center gap-2 rounded-full py-1 text-sm text-muted-foreground hover:text-heading"
        onClick={() => setOpen((v) => !v)}
        type="button"
      >
        <Marks />
        <span>
          {/* The line follows the buyer's pick in the popup («4 × 155 ₴»), until then the lowest monthly sum */}
          <span className="max-sm:hidden">або </span>
          <b className="font-semibold text-heading tabular-nums">
            {n ? `${n} × ${formatUAH(monthly(n))}` : `від ${formatUAH(monthly(max))}/міс`}
          </b>
        </span>
        <ChevronDown
          aria-hidden
          className={cn('size-4 transition-transform', open && 'rotate-180')}
        />
      </button>
      {open && (
        <div
          className="absolute top-full left-0 z-30 mt-2 w-[min(340px,calc(100vw-2rem))] rounded-[calc(var(--radius)*1.2)] border bg-card p-4 shadow-[0_20px_50px_-15px_rgb(20_40_20/0.35)]"
          id={id}
          role="dialog"
          aria-label="Оплата частинами"
        >
          <p className="mb-3 flex items-center justify-between gap-2 text-sm font-semibold text-heading">
            Оплата частинами <Marks />
          </p>
          <div
            aria-label="Кількість місяців"
            className="mb-3 grid auto-cols-fr grid-flow-col gap-1"
            role="group"
          >
            {months.map((k) => (
              <button
                aria-pressed={chosen === k}
                className={cn(
                  'h-8 rounded-full border text-[13px] tabular-nums transition-colors',
                  chosen === k
                    ? 'border-heading bg-heading text-background'
                    : 'bg-card text-heading hover:border-heading',
                )}
                key={k}
                onClick={() => setN(k)}
                type="button"
              >
                {k}
              </button>
            ))}
          </div>
          <p className="flex items-baseline justify-between text-sm">
            <span className="text-muted-foreground">
              {chosen}{' '}
              {[2, 3, 4].includes(chosen % 10) && ![12, 13, 14].includes(chosen % 100)
                ? 'платежі'
                : 'платежів'}{' '}
              по
            </span>
            <b className="text-lg text-heading tabular-nums">{formatUAH(monthly(chosen))}</b>
          </p>
          <p className="mt-1 flex items-baseline justify-between text-sm">
            <span className="text-muted-foreground">Разом</span>
            <span className="tabular-nums">{formatUAH(price)}</span>
          </p>
          <p className="mt-3 text-xs text-muted-foreground">
            Без переплати в демо. Умови залежать від банку; оформлення — під час оплати замовлення.
          </p>
        </div>
      )}
    </div>
  )
}
