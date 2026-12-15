// «Кому підійде» block: three cards side by side (stacked on phones) — who it suits (green ticks), who it does not
// (muted crosses) and what we do not promise (a shield card on the beige tone). Uses ../shared/SectionIntro and
// lucide icons.
import { Check, ShieldCheck, X } from 'lucide-react'
import React from 'react'

import type { FitCheckBlock as Props } from '@/payload-types'
import { cn } from '@/utilities/cn'

import { SectionIntro } from '../shared/SectionIntro'

type Item = { text: string; id?: string | null }

function Column({
  title,
  items,
  kind,
}: {
  title?: string | null
  items?: Item[] | null
  kind: 'yes' | 'no' | 'promise'
}) {
  if (!items?.length) return null
  const Icon = kind === 'yes' ? Check : kind === 'no' ? X : ShieldCheck
  return (
    <div
      className={cn(
        'rounded-[calc(var(--radius)*1.6)] border p-5 md:p-6',
        kind === 'promise' ? 'bg-secondary' : 'bg-card',
        kind === 'yes' && 'border-primary/40',
      )}
    >
      {title && <h3 className="text-lg font-semibold text-heading">{title}</h3>}
      <ul className="mt-4 grid gap-3">
        {items.map((it, i) => (
          <li className="flex items-start gap-3 text-[15px] leading-6" key={it.id ?? i}>
            <span
              className={cn(
                'mt-0.5 grid size-5 shrink-0 place-items-center rounded-full',
                kind === 'yes' && 'bg-primary text-primary-foreground',
                kind === 'no' && 'bg-muted-foreground/15 text-muted-foreground',
                kind === 'promise' && 'text-primary',
              )}
            >
              <Icon
                aria-hidden
                className={kind === 'promise' ? 'size-5' : 'size-3'}
                strokeWidth={kind === 'promise' ? 2 : 3}
              />
            </span>
            <span className={kind === 'no' ? 'text-foreground/75' : 'text-heading'}>{it.text}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function FitCheckBlock({
  eyebrow,
  heading,
  text,
  yesTitle,
  yes,
  noTitle,
  no,
  promiseTitle,
  promises,
}: Props) {
  if (!yes?.length && !no?.length && !promises?.length) return null
  return (
    <section className="container">
      <SectionIntro
        align="center"
        className="mb-8 md:mb-12"
        eyebrow={eyebrow}
        heading={heading}
        text={text}
      />
      <div className="grid gap-4 lg:grid-cols-3 lg:gap-5">
        <Column items={yes} kind="yes" title={yesTitle} />
        <Column items={no} kind="no" title={noTitle} />
        <Column items={promises} kind="promise" title={promiseTitle} />
      </div>
    </section>
  )
}
