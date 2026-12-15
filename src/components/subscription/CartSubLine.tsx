// A cart line's subscription (app «subscriptions», lib/subscriptions), under its title in the drawer and on the
// checkout: subscribed → «↻ Підписка» with how often (a select: the shop's intervals, or «Разова покупка» to undo);
// not yet, but the product allows it → a quiet «↻ Взяти підпискою −10%» (an offer, worded so it is not read as a discount already given) that makes it one (the plan nearest a month; the
// select offers the product's plans, lib/subscriptions subPlans; the link picks the plan with the line's quantity of
// packs: 2 packs of a 15-day product → every 30 days). Both states keep one 28 px row. The prices
// follow through the cart pricing (useSubs is in its key). Uses providers/ShopSettings useSubRules, ./useSubs.
'use client'

import { Repeat } from 'lucide-react'
import React from 'react'

import {
  defaultPlan,
  intervalLabel,
  productSubPercent,
  setSub,
  subPlans,
} from '@/lib/subscriptions'
import type { Product, Variant } from '@/payload-types'
import { useSubRules } from '@/providers/ShopSettings'

import { useSubs } from './useSubs'

export function CartSubLine({
  product,
  variant,
  quantity = 1,
}: {
  product: Product
  variant: Variant | null
  quantity?: number
}) {
  const rules = useSubRules()
  const subs = useSubs()
  const percent = productSubPercent(product, rules)
  if (!rules || percent === null) return null
  const vid = variant?.id ?? null
  const pick = subs.find((s) => s.product === product.id && s.variant === vid)
  const plans = subPlans(product, rules)

  if (!pick)
    return (
      <button
        className="mt-1 flex min-h-7 items-center gap-1 whitespace-nowrap text-xs font-medium text-primary underline-offset-2 hover:underline"
        onClick={() =>
          setSub(
            product.id,
            vid,
            (plans.find((p) => p.packs === quantity) ?? defaultPlan(plans))?.days ??
              rules.intervals[0],
          )
        }
        type="button"
      >
        <Repeat aria-hidden className="size-3.5" />
        Взяти підпискою{percent > 0 ? ` −${percent}%` : ''}
      </button>
    )

  const options = [...new Set([...plans.map((p) => p.days), pick.days])].sort((a, b) => a - b)
  return (
    <label className="mt-1 flex min-h-7 flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-heading">
      <Repeat aria-hidden className="size-3.5 shrink-0 text-primary" />
      <span className="whitespace-nowrap font-semibold">
        Підписка{percent > 0 ? ` −${percent}%` : ''}
      </span>
      <select
        aria-label="Як часто привозити"
        className="h-7 max-w-full rounded-md border border-border bg-card px-1.5 text-xs text-heading"
        onChange={(e) => setSub(product.id, vid, e.target.value ? Number(e.target.value) : null)}
        value={pick.days}
      >
        {options.map((d) => (
          <option key={d} value={d}>
            {intervalLabel(d)}
          </option>
        ))}
        <option value="">разова покупка</option>
      </select>
    </label>
  )
}
