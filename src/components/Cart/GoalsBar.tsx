// The cart's goals on one progress bar (the «tiered rewards» bar of modern carts): free delivery and the whole-cart
// automatic discounts from a sum (a gift, a percent — the engine's `goals`, at most two) as round markers placed by
// their sums; reached ones turn the accent colour. Above it the nearest goal: «Ще 888 ₴ до подарунка: Шейкер…», «Ще
// 1 888 ₴ до безкоштовної доставки», led by what is already won, then shorter so it fits one line of the
// drawer («Подарунок ваш · ще 400 ₴ — і доставка 0 ₴»); all reached — «Ваші: безкоштовна доставка й подарунок». Sums under the markers
// when they don't crowd each other. Fixed heights: the drawer doesn't jump while the answer arrives or goals change.
// Phones reserve two lines for the message (a long gift name wraps whole). Used by ./CartModal FreeShipping when the engine sends goals (drawer, «Додано в кошик», checkout). lucide icons,
// lib/currency formatUAH.
'use client'

import { Gift, Percent, Truck } from 'lucide-react'
import React from 'react'

import { formatUAH } from '@/lib/currency'
import { cn } from '@/utilities/cn'

export type Goal = { at: number; kind: 'gift' | 'discount'; title: string; reached: boolean }
type Milestone = { at: number; kind: 'ship' | 'gift' | 'discount'; title: string; reached: boolean }

const ICON = { ship: Truck, gift: Gift, discount: Percent }
const NAME = { ship: 'безкоштовна доставка', gift: 'подарунок', discount: 'знижка' }
/** A reached goal, said before the next one. */
const WON = { ship: 'Доставка безкоштовна', gift: 'Подарунок ваш', discount: 'Знижка ваша' }

export function GoalsBar({
  subtotal,
  threshold,
  freeByCode,
  goals,
}: {
  subtotal: number
  /** Free delivery from (kopecks; 0 — none) */
  threshold: number
  freeByCode: boolean
  goals: Goal[]
}) {
  const marks: Milestone[] = [
    ...(threshold > 0 || freeByCode
      ? [
          {
            at: threshold || 0,
            kind: 'ship' as const,
            title: 'Безкоштовна доставка',
            reached: freeByCode || subtotal >= threshold,
          },
        ]
      : []),
    ...goals.map((g) => ({ ...g, reached: g.reached || subtotal >= g.at })),
  ].sort((a, b) => a.at - b.at)
  const max = Math.max(1, ...marks.map((m) => m.at))
  const fill = Math.min(100, (subtotal / max) * 100)
  const next = marks.find((m) => !m.reached)
  // The highest goal already reached below the next one (said first, so reaching it doesn't look forgotten)
  const won = next ? marks.filter((m) => m.reached && m.at <= next.at).at(-1) : undefined
  // Whole hryvnias, rounded up («ще 1 430 ₴», not «1 429,81 ₴»)
  const left = next ? Math.ceil(Math.max(0, next.at - subtotal) / 100) * 100 : 0
  const pos = (m: Milestone) => (m.at / max) * 100
  // A sum under a marker only when the next one is far enough (they'd overlap on a phone)
  const roomy = (i: number) => i === marks.length - 1 || pos(marks[i + 1]) - pos(marks[i]) >= 22

  return (
    <div>
      <p
        aria-live="polite"
        className="mb-2 flex min-h-5 items-start gap-2 text-sm leading-5 text-foreground max-sm:min-h-10 max-sm:items-center sm:gap-1.5"
      >
        {next ? (
          <>
            {React.createElement(ICON[next.kind], {
              'aria-hidden': true,
              className: 'mt-0.5 size-4 shrink-0 text-primary',
              strokeWidth: 1.75,
            })}
            {/* One line from 640 px (a long gift name ends in «…», the whole line on hover); phones keep two lines */}
            <span
              className="text-pretty sm:min-w-0 sm:truncate sm:text-[13px]"
              title={`${won ? `${WON[won.kind]} · ` : ''}Ще ${formatUAH(left)} ${next.kind === 'ship' ? 'до безкоштовної доставки' : next.kind === 'gift' ? `до подарунка: ${next.title}` : `до знижки «${next.title}»`}`}
            >
              {won && (
                <span className="font-semibold whitespace-nowrap text-primary">
                  {WON[won.kind]} ·{' '}
                </span>
              )}
              {won ? 'ще' : 'Ще'}{' '}
              <b className="font-semibold whitespace-nowrap text-heading tabular-nums">
                {formatUAH(left)}
              </b>{' '}
              {won && next.kind === 'ship' ? (
                <>
                  {/* Phones break the line here: it must not start with a dash */}
                  <span className="max-sm:hidden">— </span>
                  <span className="whitespace-nowrap">і доставка 0 ₴</span>
                </>
              ) : next.kind === 'ship' ? (
                <span className="whitespace-nowrap">до безкоштовної доставки</span>
              ) : next.kind === 'gift' ? (
                <>
                  до подарунка:{' '}
                  <b className="font-semibold whitespace-nowrap text-heading">{next.title}</b>
                </>
              ) : (
                <>
                  до знижки <b className="font-semibold text-heading">«{next.title}»</b>
                </>
              )}
            </span>
          </>
        ) : (
          <>
            <Gift aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" strokeWidth={1.75} />
            <span className="text-balance sm:min-w-0 sm:truncate sm:text-[13px]">
              Ваші:{' '}
              <b className="font-semibold text-primary">
                {joinNames(marks.map((m) => NAME[m.kind]))}
              </b>
              !
            </span>
          </>
        )}
      </p>
      {/* Track and markers; padded so the end markers stay inside the box */}
      <div className="px-3">
        <div
          aria-label={next ? `До мети: ${next.title}` : 'Усі цілі кошика досягнуто'}
          aria-valuemax={100}
          aria-valuemin={0}
          aria-valuenow={Math.round(fill)}
          className="relative h-6"
          role="progressbar"
        >
          <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 overflow-hidden rounded-full bg-foreground/10">
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-500"
              style={{ width: `${fill}%` }}
            />
          </div>
          {marks.map((m) => {
            const Icon = ICON[m.kind]
            return (
              <span
                className={cn(
                  'absolute top-1/2 grid size-6 -translate-1/2 place-items-center rounded-full transition-colors duration-300',
                  m.reached
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-background text-muted-foreground ring-1 ring-border',
                )}
                key={`${m.kind}-${m.at}`}
                style={{ left: `${pos(m)}%` }}
                title={m.title}
              >
                <Icon aria-hidden className="size-3.5" strokeWidth={2} />
              </span>
            )
          })}
        </div>
        {marks.length > 1 && (
          <div
            aria-hidden
            className="relative mt-0.5 h-4 text-[11px] leading-4 text-muted-foreground tabular-nums"
          >
            {marks.map((m, i) =>
              roomy(i) ? (
                <span
                  className={cn(
                    'absolute whitespace-nowrap',
                    pos(m) > 85 ? '-translate-x-full' : '-translate-x-1/2',
                    m.reached && 'text-primary',
                  )}
                  key={`${m.kind}-${m.at}`}
                  style={{ left: pos(m) > 85 ? 'calc(100% + 12px)' : `${pos(m)}%` }}
                >
                  {formatUAH(Math.round(m.at / 100) * 100)}
                </span>
              ) : null,
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function joinNames(names: string[]) {
  // No break inside a name or after «і» (no lone «і» at a line end)
  const all = [...new Set(names)].map((n) => n.replace(/ /g, '\u00a0'))
  return all.length > 1
    ? `${all.slice(0, -1).join(', ')} і\u00a0${all[all.length - 1]}`
    : (all[0] ?? '')
}
