// Honest social proof on the storefront (client): the provider holds the counts from real orders
// (lib/socialProof.server, read once in the root layout) and <SocialProofLine> shows, for one product,
// «Купили 12 разів за тиждень» and, on the product page, «Найбільше замовлень з міста Київ». Nothing is shown
// below the thresholds set in the admin — so a new shop simply shows nothing. Uses lucide icons and lib/plural.
'use client'

import { Flame, MapPin } from 'lucide-react'
import React, { createContext, useContext } from 'react'

import type { SocialProof } from '@/lib/socialProof.server'
import { pluralUk } from '@/lib/plural'
import { cn } from '@/utilities/cn'

const Ctx = createContext<SocialProof>({})

export function SocialProofProvider({
  data,
  children,
}: {
  data: SocialProof
  children: React.ReactNode
}) {
  return <Ctx.Provider value={data}>{children}</Ctx.Provider>
}

export const useSocialProof = (id: number) => useContext(Ctx)[id]

export function SocialProofLine({
  id,
  variant = 'card',
  className,
}: {
  id: number
  variant?: 'card' | 'page'
  className?: string
}) {
  const p = useSocialProof(id)
  if (!p) return null
  const bought = `Купили ${p.week} ${pluralUk(p.week, ['раз', 'рази', 'разів'])} за тиждень`
  if (variant === 'card') {
    return (
      <p className={cn('flex items-center gap-1 text-xs font-medium text-[#b4541a]', className)}>
        <Flame aria-hidden className="size-3.5" strokeWidth={2} />
        {bought}
      </p>
    )
  }
  return (
    <p className={cn('flex flex-wrap items-center gap-x-4 gap-y-1 text-sm', className)}>
      <span className="inline-flex items-center gap-1.5 font-medium text-[#b4541a]">
        <Flame aria-hidden className="size-4" strokeWidth={2} />
        {bought}
      </span>
      {p.city && (
        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
          <MapPin aria-hidden className="size-4" strokeWidth={1.8} />
          Найбільше замовлень з міста {p.city}
        </span>
      )}
    </p>
  )
}
