// «Запросіть друга» block: on the left the intro and what each side gets (icon, title, text); on the right a white
// share card (./ShareCard: the link with «Копіювати», Telegram / Viber / WhatsApp / Facebook, a QR code to show
// from the phone). Phones: stacked. Uses ../shared (SectionIntro, BlockIcon).
import React from 'react'

import type { InviteBlock as Props } from '@/payload-types'

import { BlockIcon } from '../shared/icons'
import { SectionIntro } from '../shared/SectionIntro'
import { ShareCard } from './ShareCard'

export function InviteBlock({
  eyebrow,
  heading,
  text,
  perks,
  link,
  shareText,
  note,
  background,
}: Props) {
  const onBand = !!background && background !== 'none'
  return (
    <section className="container grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-14">
      <div className="grid gap-7 lg:col-span-6">
        <SectionIntro eyebrow={eyebrow} heading={heading} text={text} />
        {!!perks?.length && (
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-1">
            {perks.map((p) => (
              <li className="flex items-start gap-4" key={p.id ?? p.title}>
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                  <BlockIcon className="size-5" name={p.icon} />
                </span>
                <div>
                  <p className="font-semibold text-heading">{p.title}</p>
                  {p.text && (
                    <p className="mt-0.5 text-sm leading-6 text-muted-foreground">{p.text}</p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="lg:col-span-6">
        <ShareCard link={link} note={note} onBand={onBand} shareText={shareText} />
      </div>
    </section>
  )
}
