// «+40 бонусів» beside the product price: what this purchase earns (CheckoutSettings.bonuses via useBonusRules, the
// arithmetic of lib/bonuses). Nothing when the programme is off or the price earns less than 1 бонус. Sits in the
// price row (no own line, no jump). Client component.
'use client'

import { Sparkles } from 'lucide-react'
import React from 'react'

import { bonusEarned, bonusWord } from '@/lib/bonuses'
import { useBonusRules } from '@/providers/ShopSettings'

/** price in kopecks */
export function BonusLine({ price }: { price?: number | null }) {
  const rules = useBonusRules()
  const n = rules && price ? bonusEarned(price, rules) / 100 : 0
  if (!n) return null
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary" title="Бонуси нараховуються зареєстрованим покупцям, коли замовлення отримано. 1 бонус = 1 ₴.">
      <Sparkles aria-hidden className="size-3.5" />+{bonusWord(n)}
    </span>
  )
}
