// Mentor block: on the left the mentor's card (photo, name, qualification, «відповідаю протягом години» with a
// green dot, a quote, up to three facts and Telegram / Viber / phone buttons, a note under it); on the right short
// stories of people in the team (initials in a circle, name, city · since when, a format chip, the story). Phones:
// stacked. Empty Telegram / Viber / phone fall back to the shop's own (footer: socials and phone, via Faq helpLinks).
// Uses ../shared/SectionIntro, components/Media, components/ui/button, utilities/getGlobals and lucide icons.
import { MessageCircle, Phone, Send } from 'lucide-react'
import React from 'react'

import { Media } from '@/components/Media'
import { Button } from '@/components/ui/button'
import type { Media as MediaDoc, MentorBlock as Props } from '@/payload-types'

import { getCachedGlobal } from '@/utilities/getGlobals'

import { helpLinks } from '../Faq/Component'
import { SectionIntro } from '../shared/SectionIntro'

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('')

export async function MentorBlock(props: Props) {
  const { eyebrow, heading, photo, name, role, responds, quote, facts, note } = props
  const help = await helpLinks()
  const telegram = props.telegram || help.telegram
  const viber = props.viber || help.viber
  const phone = props.phone || (await getCachedGlobal('footer', 0)()).contacts?.phone || null
  const { storiesTitle, stories } = props
  const img = photo && typeof photo === 'object' ? (photo as MediaDoc) : null
  return (
    <section className="container">
      <SectionIntro className="mb-8 md:mb-10" eyebrow={eyebrow} heading={heading} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-10">
        <div>
          <div className="overflow-hidden rounded-[calc(var(--radius)*1.6)] border bg-card">
            <div className="grid gap-5 p-5 sm:grid-cols-[150px_minmax(0,1fr)] md:p-6">
              {img && (
                <div className="relative aspect-4/3 overflow-hidden rounded-[calc(var(--radius)*1.2)] bg-secondary sm:aspect-[4/5]">
                  <Media
                    fill
                    imgClassName="object-cover object-top"
                    resource={img}
                    size="(min-width: 640px) 160px, 100vw"
                  />
                </div>
              )}
              <div className="min-w-0">
                <h3 className="text-xl font-semibold text-heading">{name}</h3>
                {role && <p className="mt-0.5 text-sm font-medium text-primary">{role}</p>}
                {responds && (
                  <p className="mt-2 flex items-center gap-2 text-[13px] text-muted-foreground">
                    <span className="size-2 shrink-0 rounded-full bg-[#3fae4b] shadow-[0_0_0_3px_rgb(63_174_75/0.2)]" />
                    {responds}
                  </p>
                )}
                {quote && (
                  <p className="mt-3 text-[15px] leading-6 text-foreground/85">«{quote}»</p>
                )}
              </div>
            </div>
            {!!facts?.length && (
              <ul className="grid grid-cols-3 divide-x border-t">
                {facts.map((f, i) => (
                  <li className="px-2 py-4 text-center" key={f.id ?? i}>
                    <p className="text-xl font-bold text-heading md:text-2xl">{f.value}</p>
                    <p className="mt-0.5 text-xs leading-4 text-muted-foreground">{f.label}</p>
                  </li>
                ))}
              </ul>
            )}
            {(telegram || viber || phone) && (
              <div className="flex flex-wrap gap-2 border-t p-4 md:p-5">
                {telegram && (
                  <Button asChild className="flex-1 bg-[#1878AB] text-white hover:bg-[#146694]">
                    <a href={telegram} rel="noopener noreferrer" target="_blank">
                      <Send aria-hidden className="size-4" /> Telegram
                    </a>
                  </Button>
                )}
                {viber && (
                  <Button asChild className="flex-1 bg-[#6650E0] text-white hover:bg-[#5a46d6]">
                    <a href={viber}>
                      <MessageCircle aria-hidden className="size-4" /> Viber
                    </a>
                  </Button>
                )}
                {phone && (
                  <Button asChild className="flex-1 whitespace-nowrap" variant="outline">
                    <a href={`tel:${phone.replace(/[^\d+]/g, '')}`}>
                      <Phone aria-hidden className="size-4" /> {phone}
                    </a>
                  </Button>
                )}
              </div>
            )}
          </div>
          {note && <p className="mt-3 text-[13px] leading-5 text-muted-foreground">{note}</p>}
        </div>
        {!!stories?.length && (
          <div>
            {storiesTitle && (
              <h3 className="mb-4 text-lg font-semibold text-heading">{storiesTitle}</h3>
            )}
            <ul className="grid gap-4 sm:grid-cols-2">
              {stories.map((s, i) => (
                <li
                  className="flex flex-col rounded-[calc(var(--radius)*1.6)] border bg-card p-5"
                  key={s.id ?? i}
                >
                  <div className="flex items-center gap-3">
                    <span
                      aria-hidden
                      className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/12 text-sm font-semibold text-primary"
                    >
                      {initials(s.name)}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[15px] font-semibold text-heading">{s.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {[s.city, s.since].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                  </div>
                  <p className="mt-3 flex-1 text-sm leading-6 text-foreground/85">{s.text}</p>
                  {s.tag && (
                    <span className="mt-3 w-fit rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-heading">
                      {s.tag}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  )
}
