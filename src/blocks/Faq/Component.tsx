// FAQ block (the theme's faq): split on desktop (eyebrow, heading, text and a button on the left, questions
// on the right) or stacked (the intro centered above a narrow column of questions); one column on phones.
// Questions are an accessible accordion (Radix via components/ui/accordion), one open at a time, the first
// optionally open. Uses components/ui/button.
import { ArrowRight, Plus } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Button } from '@/components/ui/button'
import type { FaqBlock as Props } from '@/payload-types'
import { cn } from '@/utilities/cn'

export const FaqBlock: React.FC<Props> = ({
  layout,
  openFirst,
  eyebrow,
  heading,
  text,
  buttonLabel,
  buttonUrl,
  questions,
}) => {
  if (!questions?.length) return null
  const stacked = layout === 'stacked'
  const first = questions[0]?.id ?? '0'
  return (
    <section className="container">
      <div className={cn('grid gap-8', stacked ? 'mx-auto max-w-[860px]' : 'lg:grid-cols-[2fr_3fr] lg:gap-16')}>
        <div className={cn('grid content-start justify-items-start gap-4', stacked && 'justify-items-center text-center', !stacked && 'lg:sticky lg:top-6 lg:self-start')}>
          {eyebrow && (
            <p className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">{eyebrow}</p>
          )}
          {heading && <h2 className="text-3xl leading-[1.1] text-heading md:text-[36px]">{heading}</h2>}
          {text && <p className={cn('text-muted-foreground', stacked ? 'max-w-[640px]' : 'max-w-md')}>{text}</p>}
          {buttonLabel && buttonUrl && (
            <Button asChild className="bg-transparent" variant="outline">
              <Link href={buttonUrl}>
                {buttonLabel}
                <ArrowRight aria-hidden />
              </Link>
            </Button>
          )}
        </div>

        <Accordion
          className="border-t"
          collapsible
          defaultValue={openFirst ? first : undefined}
          type="single"
        >
          {questions.map((q, i) => (
            <AccordionItem className="border-b" key={q.id ?? i} value={q.id ?? String(i)}>
              <AccordionTrigger className="group items-center py-[18px] text-left font-sans text-base font-semibold text-heading hover:no-underline hover:text-primary [&>svg:last-child]:hidden">
                {q.question}
                <span
                  aria-hidden
                  className="ml-4 flex size-7 shrink-0 items-center justify-center rounded-full border text-heading transition-[transform,background-color,color] duration-200 group-data-[state=open]:rotate-45 group-data-[state=open]:border-heading group-data-[state=open]:bg-heading group-data-[state=open]:text-background"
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
      </div>
    </section>
  )
}
