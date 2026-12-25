// FAQ block (the theme's faq): split on desktop (eyebrow, heading, text and a button on the left, questions
// on the right) or stacked (the intro centered above a narrow column of questions); one column on phones.
// Questions are an accessible accordion (Radix via components/ui/accordion), one open at a time, the first
// optionally open; each «+» is data-floating-avoid (the corner chat button steps aside over it). In the split layout the left column ends with a «Консультант на зв'язку» card — the shop's
// Telegram / Viber from the Footer global (socials, else Viber by the phone) and the block's button as an outlined «Усі
// контакти» pill (lines up with the others when it wraps) — so a buyer with a question that isn't listed has a next step right there. On a band (the block's
// «Фон секції») the card is white. On phones the card comes under the questions. Uses components/ui/button, the cached Footer global and lucide icons.
import { ArrowRight, MessageCircle, Plus, Send } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { Button } from '@/components/ui/button'
import { words } from '@/features/words'
import type { FaqBlock as Props } from '@/payload-types'
import { cn } from '@/utilities/cn'
import { getCachedGlobal } from '@/utilities/getGlobals'

import { Eyebrow } from '../shared/SectionIntro'
import { Accent } from '@/components/Accent'

export const FaqBlock = async ({
  layout,
  openFirst,
  eyebrow,
  heading,
  text,
  buttonLabel,
  buttonUrl,
  questions,
  background,
}: Props) => {
  if (!questions?.length) return null
  const stacked = layout === 'stacked'
  const help = stacked ? null : await helpLinks()
  const onBand = !!background && background !== 'none'
  const first = questions[0]?.id ?? '0'
  const hasHelp = !!help && !!(help.telegram || help.viber)
  // «Консультант на зв'язку»: in the left column on desktop, under the questions on phones
  const helpCard = hasHelp ? (
    <div
      className={cn(
        'mt-2 grid w-full gap-4 lg:max-w-md rounded-[calc(var(--radius)*1.4)] p-5',
        onBand ? 'bg-card shadow-[0_8px_30px_-20px_rgba(28,42,29,0.35)]' : 'border bg-card',
      )}
    >
      <div className="flex items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
          <MessageCircle aria-hidden className="size-5" />
        </span>
        <div>
          <p className="font-semibold text-heading">Консультант на зв’язку</p>
          <p className="text-sm text-balance text-muted-foreground">{words.consultant}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {help!.telegram && (
          <a
            className="inline-flex h-10 items-center gap-2 rounded-full bg-[#1878AB] px-4 text-sm font-semibold text-white transition-opacity hover:opacity-90"
            href={help!.telegram!}
            rel="noopener noreferrer"
            target="_blank"
          >
            <Send aria-hidden className="size-4" />
            Telegram
          </a>
        )}
        {help!.viber && (
          <a
            className="inline-flex h-10 items-center gap-2 rounded-full bg-[#6650E0] px-4 text-sm font-semibold text-white transition-opacity hover:opacity-90"
            href={help!.viber!}
            rel="noopener noreferrer"
            target="_blank"
          >
            <MessageCircle aria-hidden className="size-4" />
            Viber
          </a>
        )}
        {buttonLabel && buttonUrl && (
          <Link
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-heading/25 px-4 text-sm font-semibold text-heading transition-colors hover:border-primary hover:text-primary"
            href={buttonUrl}
          >
            Усі контакти
            <ArrowRight aria-hidden className="size-4" />
          </Link>
        )}
      </div>
    </div>
  ) : null
  return (
    <section className="container">
      <div
        className={cn(
          'grid gap-8',
          stacked ? 'mx-auto max-w-215' : 'lg:grid-cols-[2fr_3fr] lg:gap-16',
        )}
      >
        <div
          className={cn(
            'grid content-start justify-items-start gap-4',
            stacked && 'justify-items-center text-center',
            !stacked && 'lg:sticky lg:top-6 lg:self-start',
          )}
        >
          {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
          {heading && (
            <h2 className="sec-title text-heading">
              <Accent text={heading} />
            </h2>
          )}
          {text && (
            <p
              className={cn(
                'text-pretty text-muted-foreground',
                stacked ? 'max-w-160' : 'max-w-md',
              )}
            >
              <Accent text={text} />
            </p>
          )}
          {hasHelp ? (
            <div className="w-full max-lg:hidden">{helpCard}</div>
          ) : (
            buttonLabel &&
            buttonUrl && (
              <Button asChild className="bg-transparent" variant="outline">
                <Link href={buttonUrl}>
                  {buttonLabel}
                  <ArrowRight aria-hidden />
                </Link>
              </Button>
            )
          )}
        </div>

        {/* A page that is only questions: a heading between its h1 and the questions (h3) */}
        {!heading && <h2 className="sr-only">Питання й відповіді</h2>}
        <Accordion
          className="border-t"
          collapsible
          defaultValue={openFirst ? first : undefined}
          type="single"
        >
          {questions.map((q, i) => (
            <AccordionItem
              className="border-b in-[.sec--card]:border-heading/15"
              key={q.id ?? i}
              value={q.id ?? String(i)}
            >
              <AccordionTrigger className="group items-center py-4.5 text-left font-sans text-base font-semibold text-heading hover:no-underline hover:text-primary [&>svg:last-child]:hidden">
                {q.question}
                <span
                  aria-hidden
                  data-floating-avoid=""
                  className="ml-4 flex size-7 shrink-0 items-center justify-center rounded-full border text-heading in-[.sec--card]:border-heading/25 transition-[transform,background-color,color] duration-200 group-data-[state=open]:rotate-45 group-data-[state=open]:border-heading group-data-[state=open]:bg-heading group-data-[state=open]:text-background"
                >
                  <Plus className="size-3.5" />
                </span>
              </AccordionTrigger>
              <AccordionContent className="pr-12 pb-5 text-[15px] leading-relaxed text-muted-foreground">
                {q.answer}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
        {helpCard && <div className="lg:hidden">{helpCard}</div>}
      </div>
    </section>
  )
}

/** The shop's Telegram and Viber links (Footer global: socials, else Viber by the phone). */
/** The shop's Telegram / Viber for «Консультант на зв'язку» (Footer global: socials, else Viber by the phone). */
export async function helpLinks() {
  const footer = await getCachedGlobal('footer', 0)()
  const social = (p: string) => (footer.socials ?? []).find((x) => x.platform === p)?.url || null
  // The shop's phone is a Viber too, unless the contact button lists its channels without Viber
  const channels = footer.contactButton?.channels ?? []
  const viberByPhone = !channels.length || channels.includes('viber')
  const digits = viberByPhone ? (footer.contacts?.phone ?? '').replace(/\D/g, '') : ''
  return {
    telegram: social('telegram'),
    instagram: social('instagram'),
    etsy: social('etsy'),
    viber: social('viber') || (digits ? `viber://chat?number=%2B${digits}` : null),
  }
}
