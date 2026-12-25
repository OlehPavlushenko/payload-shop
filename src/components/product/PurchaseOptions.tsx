// «Як купити» in the product buy box when the product can be subscribed (app «subscriptions», lib/subscriptions):
// a two-way switch «Разова покупка | ↻ Підписка −N%» over ONE row of tiles that swaps its content in place —
// once: «Більше — вигідніше» (./QuantityBreaks bare: 1 / 2 / 3 шт.); subscription: the plans (subPlans: every 15
// days 1 pack, every 30 days 2 packs… by how long a pack lasts, or the product's own «30:2, 60:4») with the price
// per delivery — and one line under them saying how it works. Both states have the same height, so nothing below
// moves. A plan sets the quantity and how often (AddToCart subscribeDays); the stepper may still change the packs.
// Products that can't be subscribed get the plain QuantityBreaks from ProductBuyBox instead. With `packDays` («Курс
// прийому») both states are rows (CourseRow): the courses, or the plans «Раз на 30 днів · 1 уп. · 14 ₴ / день», in a box
// as tall as the longer list.
// Uses providers/ShopSettings useSubRules, lib/quantityBreaks, formatUAH, cn, lucide.
'use client'

import { Repeat } from 'lucide-react'
import React, { useState } from 'react'

import { formatUAH } from '@/lib/currency'
import type { PromoGroup } from '@/lib/discounts/promoBadges'
import { eachPrice, type Tier } from '@/lib/quantityBreaks'
import {
  defaultPlan,
  intervalLabel,
  intervalShort,
  productSubPercent,
  subPlans,
  type SubPlan,
} from '@/lib/subscriptions'
import type { Product } from '@/payload-types'
import { useSubRules } from '@/providers/ShopSettings'
import { cn } from '@/utilities/cn'

import { courseDays, perDayText } from '@/lib/course'

import { CourseRow, QuantityBreaks, rowsHeight, TILE, TILE_ON } from './QuantityBreaks'

/** The buy box's choice: days null = once; else every N days. percent null = the product can't be subscribed. */
export function useSubscribeChoice(product: Product) {
  const rules = useSubRules()
  const percent = productSubPercent(product, rules)
  const plans = rules && percent !== null ? subPlans(product, rules) : []
  const [days, setDays] = useState<number | null>(null)
  return {
    rules,
    percent: plans.length ? percent : null,
    plans,
    days: percent === null ? undefined : days,
    setDays,
  }
}

type Props = {
  choice: ReturnType<typeof useSubscribeChoice>
  price: number
  quantity: number
  max: number
  setQuantity: (q: number) => void
  tiers: Tier[]
  popular: number
  promoted?: number | null
  group?: PromoGroup | null
  /** Days one pack lasts: «Курс прийому» rows. */
  packDays?: number | null
}

/** What one delivery of a plan costs: the subscription percent or the volume tier, whichever is bigger (as the cart). */
function planTotal(price: number, packs: number, percent: number, tiers: Tier[]) {
  const sub = price * packs - Math.round((price * packs * percent) / 10000) * 100
  const tier = tiers.filter((t) => packs >= t.quantity).at(-1)
  const vol = tier ? eachPrice(price, tier.percent) * packs : Infinity
  return Math.min(sub, vol)
}

export function PurchaseOptions({
  choice,
  price,
  quantity,
  max,
  setQuantity,
  tiers,
  popular,
  promoted,
  group,
  packDays,
}: Props) {
  const { rules, percent, plans, days, setDays } = choice
  // The last plan picked stays when switching back to «Підписка»
  const [last, setLast] = useState<SubPlan | undefined>(() => defaultPlan(plans))
  if (!rules || percent === null || !plans.length) return null
  const on = days != null

  const pick = (plan: SubPlan | undefined) => {
    if (!plan) return
    setLast(plan)
    setDays(plan.days)
    setQuantity(Math.min(plan.packs, Math.max(1, max)))
  }

  return (
    <fieldset className="flex flex-col gap-2.5" data-floating-avoid>
      <legend className="sr-only">Як купити</legend>

      <div
        className="grid grid-cols-2 gap-1 rounded-(--btn-radius) bg-secondary p-1"
        role="radiogroup"
      >
        <Segment checked={!on} onSelect={() => setDays(null)}>
          Разова покупка
        </Segment>
        <Segment checked={on} onSelect={() => pick(last ?? defaultPlan(plans))}>
          <Repeat aria-hidden className="size-4 shrink-0" />
          Підписка
          {percent > 0 && (
            <span className="rounded-full bg-sale px-1.5 text-xs leading-5 font-semibold text-white tabular-nums">
              −{percent}%
            </span>
          )}
        </Segment>
      </div>

      {/* One row, its content swapped in place */}
      {packDays ? (
        <div
          className="flex flex-col"
          style={{
            minHeight: `calc(${rowsHeight(Math.max(plans.length, tiers.length ? tiers.length + 1 : 3))} + 0.25rem)`,
          }}
        >
          {!on ? (
            <QuantityBreaks
              bare
              max={max}
              onChange={setQuantity}
              packDays={packDays}
              popular={popular}
              price={price}
              promoted={promoted}
              group={group}
              quantity={Math.min(quantity, max)}
              tiers={tiers}
            />
          ) : (
            <div
              aria-label="Як часто привозити"
              className="flex flex-col gap-2 pt-1"
              role="radiogroup"
            >
              {plans.map((p) => {
                const total = planTotal(price, p.packs, percent, tiers)
                return (
                  <CourseRow
                    checked={p.days === days}
                    chip={(() => {
                      // The switch already says «−N%»: a row repeats it only when its own saving differs
                      const off = Math.round((1 - total / (price * p.packs)) * 100)
                      return off > 0 && off !== percent ? `−${off}%` : null
                    })()}
                    disabled={p.packs > max}
                    full={price * p.packs}
                    key={`${p.days}-${p.packs}`}
                    name="sub-plan"
                    onSelect={() => pick(p)}
                    sub={
                      <>
                        <span className="whitespace-nowrap">{p.packs} уп.</span> ·{' '}
                        <span className="whitespace-nowrap">
                          {perDayText(total / (packDays * p.packs))} / день
                        </span>
                      </>
                    }
                    sum={total}
                    title={`Раз на ${courseDays(p.days)}`}
                  />
                )
              })}
            </div>
          )}
        </div>
      ) : !on ? (
        <QuantityBreaks
          bare
          max={max}
          onChange={setQuantity}
          popular={popular}
          price={price}
          promoted={promoted}
          group={group}
          quantity={Math.min(quantity, max)}
          tiers={tiers}
        />
      ) : (
        <div
          className={cn(
            'grid gap-2',
            plans.length === 1 ? 'grid-cols-1' : plans.length === 2 ? 'grid-cols-2' : 'grid-cols-3',
          )}
          role="radiogroup"
          aria-label="Як часто привозити"
        >
          {plans.map((p) => {
            const chosen = p.days === days
            const total = planTotal(price, p.packs, percent, tiers)
            return (
              <label
                className={cn(
                  TILE,
                  chosen && TILE_ON,
                  p.packs > max && 'cursor-not-allowed opacity-50',
                )}
                key={`${p.days}-${p.packs}`}
              >
                <input
                  checked={chosen}
                  className="sr-only"
                  disabled={p.packs > max}
                  name="sub-plan"
                  onChange={() => pick(p)}
                  type="radio"
                />
                <span className="text-sm font-semibold whitespace-nowrap text-heading">
                  {intervalShort(p.days)}
                </span>
                <span className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                  {p.packs} уп. · {formatUAH(Math.round(total / 100) * 100)}
                </span>
              </label>
            )
          })}
        </div>
      )}

      {/* How it works: both texts in one grid cell, so the box is as tall as the longer one and nothing moves */}
      <div className="grid text-xs leading-5 text-pretty text-muted-foreground">
        {[
          `Привозимо ${intervalLabel(days ?? last?.days ?? plans[0].days)}. За ${rules.remindDays} дні нагадаємо\u00a0— без вашого «так» не відправимо. Скасувати можна будь\u2011коли.`,
          percent > 0
            ? `Підпискою на −${percent}% дешевше: привозимо регулярно, а кожну доставку ви підтверджуєте.`
            : 'Підпискою: привозимо регулярно, кожну доставку ви підтверджуєте самі.',
        ].map((text, i) => (
          <p
            aria-hidden={(i === 0) !== on}
            className={cn('[grid-area:1/1]', (i === 0) !== on && 'invisible')}
            key={i}
          >
            {text}
          </p>
        ))}
      </div>
    </fieldset>
  )
}

function Segment({
  checked,
  onSelect,
  children,
}: {
  checked: boolean
  onSelect: () => void
  children: React.ReactNode
}) {
  return (
    <button
      aria-checked={checked}
      className={cn(
        'flex h-10 min-w-0 items-center justify-center gap-1.5 rounded-[calc(var(--btn-radius)-2px)] px-2 text-sm font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
        checked
          ? 'bg-card text-heading shadow-[0_1px_3px_rgb(0_0_0/0.12)]'
          : 'text-muted-foreground hover:text-heading',
      )}
      onClick={onSelect}
      role="radio"
      type="button"
    >
      {children}
    </button>
  )
}
