'use client'
// «Впізнаєте себе?» statements: cards that toggle «так» (a ring turns into a green tick, the card tints), then a
// line in reserved space that swaps from the hint to the result («{n} з {total} …») and a button. Two columns from
// tablets. Uses components/ui/button and lucide icons.
import { ArrowRight, Check } from 'lucide-react'
import Link from 'next/link'
import React, { useState } from 'react'

import { Button } from '@/components/ui/button'
import { cn } from '@/utilities/cn'

type Props = {
  items: string[]
  idle: string
  result: string
  button: { label: string; url: string } | null
}

export function SelfCheckClient({ items, idle, result, button }: Props) {
  const [on, setOn] = useState<boolean[]>(() => items.map(() => false))
  const n = on.filter(Boolean).length
  const line = n ? result.replace('{n}', String(n)).replace('{total}', String(items.length)) : idle
  return (
    <div className="mx-auto max-w-230">
      <ul className="grid gap-3 md:grid-cols-2 md:gap-4">
        {items.map((t, i) => (
          <li key={i}>
            <button
              aria-pressed={on[i]}
              className={cn(
                'flex h-full w-full items-start gap-4 rounded-[calc(var(--radius)*1.6)] border bg-card p-4 text-left transition-colors md:p-5',
                'hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                on[i] && 'border-primary bg-primary/[0.07] hover:border-primary',
              )}
              onClick={() => setOn((s) => s.map((v, k) => (k === i ? !v : v)))}
              type="button"
            >
              <span
                className={cn(
                  'mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border-2 border-primary/40 transition-colors',
                  on[i] && 'border-primary bg-primary text-primary-foreground',
                )}
              >
                <Check
                  aria-hidden
                  className={cn('size-3.5 transition-opacity', on[i] ? 'opacity-100' : 'opacity-0')}
                  strokeWidth={3}
                />
              </span>
              <span className="text-[15px] leading-6 font-medium text-heading md:text-base">
                {t}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-6 grid justify-items-center gap-4 text-center md:mt-8">
        <p
          aria-live="polite"
          className={cn(
            'min-h-12 max-w-[56ch] text-base leading-6 md:min-h-6',
            n ? 'font-semibold text-primary' : 'text-muted-foreground',
          )}
        >
          {line}
        </p>
        {button && (
          <Button asChild size="lg">
            <Link href={button.url}>
              {button.label}
              <ArrowRight aria-hidden className="size-4" />
            </Link>
          </Button>
        )}
      </div>
    </div>
  )
}
