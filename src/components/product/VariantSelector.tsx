// Variant option pills grouped by type («Тривалість: 1 місяць»): the chosen one filled green, combinations
// that don't exist or are out of stock crossed out (still clickable: they jump to the closest variant).
// The choice lives in the URL (?variant=…); uses useProductSelection and next/navigation's router.
'use client'

import type { Product } from '@/payload-types'

import { cn } from '@/utilities/cn'
import { useRouter } from 'next/navigation'
import React from 'react'

import { useProductSelection } from './useProductSelection'

export function VariantSelector({ product }: { product: Product }) {
  const router = useRouter()
  const { hasVariants, groups } = useProductSelection(product)

  if (!hasVariants) return null

  return (
    <div className="flex flex-col gap-5">
      {groups.map(({ type, options, chosen }) => {
        const labelID = `variant-type-${type.id}`
        return (
          <div key={type.id}>
            <p className="mb-2.5 text-sm text-foreground" id={labelID}>
              <span className="font-semibold text-heading">{type.label}:</span>{' '}
              {chosen?.label}
            </p>
            <div aria-labelledby={labelID} className="flex flex-wrap gap-2" role="group">
              {options.map(({ option, active, available, href }) => (
                <button
                  aria-pressed={active}
                  className={cn(
                    'h-10 rounded-[10px] border px-4 text-sm transition-colors outline-none',
                    'focus-visible:ring-[3px] focus-visible:ring-ring/50',
                    active
                      ? 'border-primary bg-primary font-medium text-primary-foreground'
                      : 'border-border bg-card text-heading hover:border-primary',
                    !available && 'line-through decoration-1',
                    !available && !active && 'text-muted-foreground opacity-70',
                  )}
                  key={option.id}
                  onClick={() => router.replace(href, { scroll: false })}
                  title={available ? undefined : `${option.label} — немає в наявності`}
                  type="button"
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}
