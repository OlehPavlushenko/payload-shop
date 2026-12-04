// Comparison block: two options side by side as a real table — the row labels on the left, the plain option in
// the middle and the highlighted one on the right (a soft green column with a green border, its badge on top and
// its button at the bottom). «+» shows a tick, «-» a dash, anything else as text. Phones: the same 3 columns,
// narrower labels, the button full width under the table. Uses ../shared (SectionIntro), components/ui/button and lucide icons.
import { Check, Minus } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

import { Button } from '@/components/ui/button'
import type { ComparisonBlock as Props } from '@/payload-types'
import { cn } from '@/utilities/cn'

import { SectionIntro } from '../shared/SectionIntro'

function Value({ v, strong }: { v?: string | null; strong?: boolean }) {
  const t = (v ?? '').trim()
  if (t === '+')
    return (
      <span className="inline-grid size-6 place-items-center rounded-full bg-primary text-primary-foreground">
        <Check aria-label="так" className="size-3.5" strokeWidth={3} />
      </span>
    )
  if (!t || t === '-' || t === '—')
    return <Minus aria-label="ні" className="mx-auto size-4 text-muted-foreground/60" />
  return (
    <span
      className={cn(
        'text-sm leading-5 md:text-[15px]',
        strong ? 'font-semibold text-heading' : 'text-foreground',
      )}
    >
      {t}
    </span>
  )
}

export function ComparisonBlock({
  eyebrow,
  heading,
  text,
  leftTitle,
  leftNote,
  rightTitle,
  rightNote,
  rightBadge,
  rows,
  buttonLabel,
  buttonUrl,
  note,
}: Props) {
  if (!rows?.length) return null
  const hi = 'bg-primary/[0.07] border-x-2 border-primary'
  return (
    <section className="container">
      <SectionIntro
        align="center"
        className="mb-8 md:mb-12"
        eyebrow={eyebrow}
        heading={heading}
        text={text}
      />
      <div className="mx-auto max-w-[880px]">
        <table className="w-full table-fixed border-separate border-spacing-0 text-center">
          <colgroup>
            <col className="w-[36%] md:w-[40%]" />
            <col />
            <col />
          </colgroup>
          <thead>
            <tr>
              <th className="p-0" scope="col">
                <span className="sr-only">Що порівнюємо</span>
              </th>
              <th className="px-2 pt-5 pb-4 align-bottom md:px-4" scope="col">
                <span className="block text-base font-semibold text-heading md:text-lg">
                  {leftTitle}
                </span>
                {leftNote && (
                  <span className="mt-0.5 block text-xs font-normal text-muted-foreground md:text-sm">
                    {leftNote}
                  </span>
                )}
              </th>
              <th
                className={cn(
                  hi,
                  'relative rounded-t-[calc(var(--radius)*1.6)] border-t-2 px-2 pt-7 pb-4 align-bottom md:px-4',
                )}
                scope="col"
              >
                {rightBadge && (
                  <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 rounded-full bg-primary px-3 py-1 text-[11px] font-semibold whitespace-nowrap text-primary-foreground md:text-xs">
                    {rightBadge}
                  </span>
                )}
                <span className="block text-base font-semibold text-primary md:text-lg">
                  {rightTitle}
                </span>
                {rightNote && (
                  <span className="mt-0.5 block text-xs font-normal text-muted-foreground md:text-sm">
                    {rightNote}
                  </span>
                )}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.id ?? i}>
                <th
                  className="border-t py-3.5 pr-2 text-left text-[13px] leading-5 font-medium text-foreground md:py-4 md:pr-4 md:text-[15px]"
                  scope="row"
                >
                  {r.label}
                </th>
                <td className="border-t px-2 py-3.5 md:px-4 md:py-4">
                  <Value v={r.left} />
                </td>
                <td className={cn(hi, 'border-t border-t-primary/20 px-2 py-3.5 md:px-4 md:py-4')}>
                  <Value strong v={r.right} />
                </td>
              </tr>
            ))}
            <tr>
              <td className="border-t" />
              <td className="border-t" />
              <td
                className={cn(
                  hi,
                  'h-4 rounded-b-[calc(var(--radius)*1.6)] border-b-2 border-t-primary/20 px-2 md:px-4 md:pt-2 md:pb-5',
                )}
              >
                {buttonLabel && buttonUrl && (
                  <Button asChild className="w-full max-md:hidden">
                    <Link href={buttonUrl}>{buttonLabel}</Link>
                  </Button>
                )}
              </td>
            </tr>
          </tbody>
        </table>
        {buttonLabel && buttonUrl && (
          <Button asChild className="mt-5 w-full md:hidden" size="lg">
            <Link href={buttonUrl}>{buttonLabel}</Link>
          </Button>
        )}
        {note && (
          <p className="mt-5 text-center text-[13px] leading-5 text-muted-foreground">{note}</p>
        )}
      </div>
    </section>
  )
}
