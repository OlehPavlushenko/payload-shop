// «+40 бонусів»: what this purchase earns (CheckoutSettings.bonuses via useBonusRules, the arithmetic of
// lib/bonuses). Nothing when the programme is off or the price earns less than 1 бонус. Plain muted text with a small
// icon, so it sits quietly in the product page's line under the price beside «Оплата частинами». Client component.
'use client'

import { Sparkles } from 'lucide-react'
import React from 'react'

import { bonusEarned, bonusWord } from '@/lib/bonuses'
import { useBonusRules } from '@/providers/ShopSettings'
import { cn } from '@/utilities/cn'

/** price in kopecks */
export function BonusLine({ price, className }: { price?: number | null; className?: string }) {
  const rules = useBonusRules()
  const n = rules && price ? bonusEarned(price, rules) / 100 : 0
  if (!n) return null
  return (
    <span
      className={cn('inline-flex items-center gap-1.5 text-sm text-muted-foreground', className)}
      title="Бонуси нараховуються зареєстрованим покупцям, коли замовлення отримано. 1 бонус = 1 ₴."
    >
      <Sparkles aria-hidden className="size-3.5 text-primary" strokeWidth={1.75} />
      <span>
        <b className="font-semibold text-heading">+{bonusWord(n)}</b>
        <span className="max-sm:hidden"> на наступні покупки</span>
      </span>
    </span>
  )
}
