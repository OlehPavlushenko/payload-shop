'use client'
// Savings calculator: rows of products (photo, name, retail → partner price, a 0–9 stepper «шт. на місяць») and a
// result card — retail vs partner per month as two bars, the saving per month and, big, per year, plus the starter
// set's own saving. Desktop: the card sticks beside the list; phones: a slim «за рік» bar sticks near the bottom of
// the screen (above the floating contact button) while the list is in view, the full card follows the list. Numbers use tabular figures so nothing jumps.
// Uses lib/currency (formatUAH), components/ui/button and lucide icons.
import { ArrowRight, Minus, Plus } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { tieNumbers } from '@/utilities/tieNumbers'
import React, { useState } from 'react'

import { Button } from '@/components/ui/button'
import { formatUAH } from '@/lib/currency'

export type CalcItem = {
  id: number
  title: string
  slug: string
  image: string | null
  price: number
  qty: number
}

type Props = {
  items: CalcItem[]
  discount: number
  starter: { title: string; slug: string; saving: number } | null
  button: { label: string; url: string } | null
  note: string
}

/** Partner price of one piece, rounded to whole hryvnias (kopecks in, kopecks out). */
const partner = (kop: number, d: number) => Math.round((kop * (100 - d)) / 10000) * 100

export function SavingsCalcClient({ items, discount, starter, button, note }: Props) {
  const [qty, setQty] = useState<number[]>(() => items.map((i) => i.qty))
  const set = (i: number, d: number) =>
    setQty((q) => q.map((v, k) => (k === i ? Math.min(9, Math.max(0, v + d)) : v)))
  const retail = items.reduce((s, it, i) => s + it.price * qty[i]!, 0)
  const ours = items.reduce((s, it, i) => s + partner(it.price, discount) * qty[i]!, 0)
  const month = retail - ours
  const year = month * 12
  const pct = retail ? Math.round((ours / retail) * 100) : 0

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-start lg:gap-10">
      <div>
        <ul className="divide-y rounded-[calc(var(--radius)*1.6)] border bg-card">
          {items.map((it, i) => (
            <li className="flex items-center gap-3 p-3 md:gap-4 md:p-4" key={it.id}>
              <Link
                aria-hidden
                className="relative size-14 shrink-0 overflow-hidden rounded-lg bg-secondary md:size-16"
                href={`/products/${it.slug}`}
                tabIndex={-1}
              >
                {it.image && (
                  <Image alt="" className="object-cover" fill sizes="64px" src={it.image} />
                )}
              </Link>
              <div className="min-w-0 flex-1">
                <Link
                  className="line-clamp-2 text-sm leading-5 font-medium text-heading hover:underline md:text-[15px]"
                  href={`/products/${it.slug}`}
                >
                  {it.title}
                </Link>
                <p className="mt-1 text-[13px] tabular-nums">
                  <span className="text-muted-foreground line-through">{formatUAH(it.price)}</span>{' '}
                  <span className="font-semibold text-primary">
                    {formatUAH(partner(it.price, discount))}
                  </span>
                </p>
              </div>
              <div
                aria-label={`${it.title}: штук на місяць`}
                className="flex shrink-0 items-center rounded-full border bg-background"
                role="group"
              >
                <button
                  aria-label="Менше"
                  className="grid size-9 place-items-center rounded-full disabled:opacity-30"
                  disabled={!qty[i]}
                  onClick={() => set(i, -1)}
                  type="button"
                >
                  <Minus aria-hidden className="size-4" />
                </button>
                <span className="w-6 text-center text-sm font-semibold tabular-nums">{qty[i]}</span>
                <button
                  aria-label="Більше"
                  className="grid size-9 place-items-center rounded-full disabled:opacity-30"
                  disabled={qty[i]! >= 9}
                  onClick={() => set(i, 1)}
                  type="button"
                >
                  <Plus aria-hidden className="size-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
        <div className="sticky bottom-22 z-10 mt-3 flex items-center justify-between gap-3 rounded-full bg-heading px-5 py-3 text-background shadow-lg lg:hidden">
          <span className="text-sm">Економія за рік</span>
          <span className="text-lg font-bold tabular-nums">{formatUAH(year)}</span>
        </div>
      </div>

      <div
        aria-live="polite"
        className="rounded-[calc(var(--radius)*1.6)] bg-heading p-6 text-background md:p-8 lg:sticky lg:top-28"
      >
        <p className="text-sm opacity-80">Ваш кошик на місяць</p>
        <div className="mt-4 grid gap-3">
          <div>
            <div className="flex justify-between text-sm">
              <span className="opacity-80">У роздріб</span>
              <span className="tabular-nums">{formatUAH(retail)}</span>
            </div>
            <div className="mt-1.5 h-2.5 rounded-full bg-background/20">
              <div
                className="h-full rounded-full bg-background/55"
                style={{ width: retail ? '100%' : '0%' }}
              />
            </div>
          </div>
          <div>
            <div className="flex justify-between text-sm">
              <span className="opacity-80">Партнером (−{discount}%)</span>
              <span className="font-semibold tabular-nums">{formatUAH(ours)}</span>
            </div>
            <div className="mt-1.5 h-2.5 rounded-full bg-background/20">
              <div
                className="h-full rounded-full bg-[color-mix(in_oklab,var(--brand)_45%,white)] transition-[width] duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-4 border-t border-background/20 pt-5">
          <div>
            <p className="text-xs opacity-75">Щомісяця</p>
            <p className="mt-1 text-xl font-semibold tabular-nums">{formatUAH(month)}</p>
          </div>
          <div>
            <p className="text-xs opacity-75">За рік</p>
            <p className="mt-1 font-heading text-[clamp(28px,20px+1.6vw,40px)] leading-none font-bold tracking-tight text-[color-mix(in_oklab,var(--brand)_35%,white)] tabular-nums">
              {formatUAH(year)}
            </p>
          </div>
        </div>
        {starter && (
          <p className="mt-5 rounded-xl bg-background/10 px-4 py-3 text-sm leading-5">
            + <span className="font-semibold tabular-nums">{formatUAH(starter.saving)}</span> вигоди
            вже на першому замовленні —{' '}
            <Link className="underline underline-offset-2" href={`/products/${starter.slug}`}>
              {tieNumbers(starter.title)}
            </Link>
          </p>
        )}
        {button && (
          <Button
            asChild
            className="mt-6 w-full bg-background text-heading hover:bg-background/90"
            size="lg"
          >
            <Link href={button.url}>
              {button.label}
              <ArrowRight aria-hidden className="size-4" />
            </Link>
          </Button>
        )}
        {note && <p className="mt-4 text-xs leading-5 opacity-70">{tieNumbers(note)}</p>}
      </div>
    </div>
  )
}
