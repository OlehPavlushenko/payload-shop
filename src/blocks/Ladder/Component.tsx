// «Welcome і кваліфікації» block: the welcome programme as a green card (condition, gift, photo) beside the
// qualification ladder — from tablets a staircase of columns growing to the right (gift on top, points in the step,
// name and months under it), on phones a vertical list along a line. The period and the «terms are set by the
// company» note sit under it. Uses ../shared/SectionIntro, components/Media and lucide icons.
import { Gift, Trophy } from 'lucide-react'
import React from 'react'

import { Media } from '@/components/Media'
import type { LadderBlock as Props, Media as MediaDoc } from '@/payload-types'

import { SectionIntro } from '../shared/SectionIntro'

/** «Бізнес-Організатор» never breaks at its hyphen (a no-break hyphen, U+2011). */
const noBreakHyphen = (t?: string | null) => (t ?? '').replace(/-/g, '‑')

export function LadderBlock({ eyebrow, heading, text, welcome, ranks, period, note }: Props) {
  const n = ranks?.length ?? 0
  if (!n && !welcome?.title) return null
  const img =
    welcome?.image && typeof welcome.image === 'object' ? (welcome.image as MediaDoc) : null
  return (
    <section className="container">
      <SectionIntro
        align="center"
        className="mb-8 md:mb-12"
        eyebrow={eyebrow}
        heading={heading}
        text={text}
      />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-8">
        {welcome?.title && (
          <div className="flex flex-col overflow-hidden rounded-[calc(var(--radius)*1.6)] bg-primary text-primary-foreground">
            {img && (
              <div className="relative aspect-16/10 bg-background">
                <Media
                  fill
                  imgClassName="object-cover"
                  resource={img}
                  size="(min-width: 1024px) 33vw, 100vw"
                />
              </div>
            )}
            <div className="flex flex-1 flex-col gap-3 p-6 md:p-7">
              <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-background/15 px-3 py-1 text-xs font-semibold tracking-wide uppercase">
                <Gift aria-hidden className="size-3.5" /> Для новачків
              </span>
              <h3 className="text-2xl font-semibold text-primary-foreground">{welcome.title}</h3>
              {welcome.condition && (
                <p className="text-[15px] leading-6 font-medium">{welcome.condition}</p>
              )}
              {welcome.gift && (
                <p className="text-[15px] leading-6">
                  <span className="opacity-80">Подарунок: </span>
                  <span className="font-semibold">{welcome.gift}</span>
                </p>
              )}
              {welcome.text && <p className="text-sm leading-6 opacity-85">{welcome.text}</p>}
            </div>
          </div>
        )}
        {!!n && (
          <div className="flex flex-col rounded-[calc(var(--radius)*1.6)] border bg-card p-5 md:p-7">
            <p className="flex items-center gap-2 text-sm font-semibold text-heading">
              <Trophy aria-hidden className="size-4 text-primary" /> Кваліфікації й подарунки від
              компанії
            </p>
            <ol className="mt-auto hidden items-end gap-2 pt-6 md:flex lg:gap-3">
              {ranks!.map((r, i) => (
                <li
                  className="flex min-w-0 flex-1 flex-col items-center text-center"
                  key={r.id ?? i}
                >
                  <p className="mb-2 line-clamp-2 min-h-10 text-xs leading-5 font-medium text-primary">
                    {r.gift}
                  </p>
                  <div
                    className="flex w-full flex-col justify-end rounded-t-xl px-1 pb-3"
                    style={{
                      height: `${110 + (i * 190) / Math.max(1, n - 1)}px`,
                      background: `color-mix(in oklab, var(--brand) ${Math.round(12 + (30 * i) / Math.max(1, n - 1))}%, transparent)`,
                    }}
                  >
                    <span className="text-lg font-bold text-heading tabular-nums lg:text-xl">
                      {r.points}
                    </span>
                    <span className="text-[11px] text-foreground/70">балів</span>
                  </div>
                  <p className="mt-2 min-h-8 text-[13px] leading-4 font-semibold text-heading">
                    {noBreakHyphen(r.name)}
                  </p>
                  {r.months && (
                    <p className="mt-1 text-[11px] text-muted-foreground">утримати {r.months}</p>
                  )}
                </li>
              ))}
            </ol>
            <ol className="mt-5 grid border-l-2 border-primary/25 pl-5 md:hidden">
              {ranks!.map((r, i) => (
                <li className="relative pb-5 last:pb-0" key={r.id ?? i}>
                  <span className="absolute top-1.5 -left-[27px] size-3 rounded-full border-2 border-card bg-primary" />
                  <p className="text-[15px] font-semibold text-heading">{noBreakHyphen(r.name)}</p>
                  <p className="text-sm text-foreground/80">
                    <span className="font-semibold tabular-nums">{r.points}</span> балів
                    {r.months ? ` · утримати ${r.months}` : ''}
                  </p>
                  {r.gift && <p className="text-sm font-medium text-primary">{r.gift}</p>}
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
      {(period || note) && (
        <p className="mx-auto mt-5 max-w-[80ch] text-center text-[13px] leading-5 text-muted-foreground">
          {period && <span className="font-medium text-foreground/80">{period}. </span>}
          {note}
        </p>
      )}
    </section>
  )
}
