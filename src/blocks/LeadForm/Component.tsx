// «Заявка» block: a sign-up section. Desktop: the intro, ticked points and «Консультант на зв'язку» (the shop's
// Telegram / Viber, from Faq helpLinks) on the left; the form-builder form in a white card on the right with its
// own title and a small note under it. Phones: stacked, the form after the points, the contacts last. The form
// posts to /api/form-submissions (managers get a Telegram alert, lib/formNotify.server). Uses Form/Component
// (bare), ../shared (SectionIntro) and lucide icons.
import { Check, MessageCircle, Send } from 'lucide-react'
import React from 'react'

import { FormBlock } from '@/blocks/Form/Component'
import { helpLinks } from '@/blocks/Faq/Component'
import type { LeadFormBlock as Props } from '@/payload-types'
import { cn } from '@/utilities/cn'

import { SectionIntro } from '../shared/SectionIntro'

export async function LeadFormBlock({
  eyebrow,
  heading,
  text,
  points,
  form,
  formTitle,
  note,
  showContacts,
  background,
}: Props) {
  if (!form || typeof form !== 'object') return null
  const onBand = !!background && background !== 'none'
  const help = showContacts !== false ? await helpLinks() : null
  const contacts = help && (help.telegram || help.viber) && (
    <div className="grid gap-3">
      <p className="flex items-center gap-2 text-sm font-semibold text-heading">
        <MessageCircle aria-hidden className="size-4 text-primary" /> Хочете спершу поговорити?
      </p>
      <div className="flex flex-wrap gap-2">
        {help.telegram && (
          <a
            className="inline-flex h-10 items-center gap-2 rounded-full bg-[#229ED9] px-4 text-sm font-semibold text-white hover:bg-[#1b8cc2]"
            href={help.telegram}
            rel="noopener"
            target="_blank"
          >
            <Send aria-hidden className="size-4" /> Telegram
          </a>
        )}
        {help.viber && (
          <a
            className="inline-flex h-10 items-center gap-2 rounded-full bg-[#7360F2] px-4 text-sm font-semibold text-white hover:bg-[#5f4dde]"
            href={help.viber}
          >
            <MessageCircle aria-hidden className="size-4" /> Viber
          </a>
        )}
      </div>
    </div>
  )
  return (
    <section className="container grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-14">
      <div className="grid content-start gap-7 lg:col-span-5 lg:pt-4">
        <SectionIntro eyebrow={eyebrow} heading={heading} text={text} />
        {!!points?.length && (
          <ul className="grid gap-3">
            {points.map((p) => (
              <li
                className="flex items-start gap-3 text-[15px] leading-6 text-heading"
                key={p.id ?? p.text}
              >
                <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
                  <Check aria-hidden className="size-3" strokeWidth={3} />
                </span>
                {p.text}
              </li>
            ))}
          </ul>
        )}
        {contacts && <div className="max-lg:hidden">{contacts}</div>}
      </div>
      <div className="lg:col-span-7">
        <div
          className={cn(
            'rounded-[calc(var(--radius)*2)] bg-card p-5 md:p-8',
            onBand
              ? 'shadow-[0_16px_40px_-28px_rgb(28_42_29/0.45)]'
              : 'border shadow-[0_16px_40px_-32px_rgb(28_42_29/0.4)]',
          )}
        >
          {formTitle && (
            <h3 className="mb-5 text-xl font-semibold text-heading md:text-2xl">{formTitle}</h3>
          )}
          {/* @ts-expect-error - the form builder's Form type and the generated one differ in details */}
          <FormBlock bare enableIntro={false} form={form} />
        </div>
        {note && <p className="mt-4 text-[13px] leading-5 text-muted-foreground">{note}</p>}
      </div>
      {contacts && <div className="lg:hidden">{contacts}</div>}
    </section>
  )
}
