// FAQ block: split layout on desktop (eyebrow, heading, text and a button on the left; questions on the
// right), stacked on phones. Questions are an accessible accordion (Radix via components/ui/accordion), one
// open at a time. Uses components/ui/button.
import Link from 'next/link'
import React from 'react'

import { Plus } from 'lucide-react'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Button } from '@/components/ui/button'
import type { FaqBlock as Props } from '@/payload-types'

export const FaqBlock: React.FC<Props> = ({ eyebrow, heading, text, buttonLabel, buttonUrl, questions }) => {
  if (!questions?.length) return null
  return (
    <section className="container">
      <div className="grid gap-8 lg:grid-cols-12 lg:gap-14">
        <div className="lg:col-span-5">
          {eyebrow && (
            <p className="mb-3 text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">{eyebrow}</p>
          )}
          {heading && <h2 className="text-3xl leading-[1.1] text-heading md:text-[36px]">{heading}</h2>}
          {text && <p className="mt-4 max-w-md text-foreground">{text}</p>}
          {buttonLabel && buttonUrl && (
            <Button asChild className="mt-6" variant="outline">
              <Link href={buttonUrl}>{buttonLabel}</Link>
            </Button>
          )}
        </div>

        <Accordion className="border-t lg:col-span-7" collapsible type="single">
          {questions.map((q, i) => (
            <AccordionItem
              className="border-b"
              key={q.id ?? i}
              value={q.id ?? String(i)}
            >
              <AccordionTrigger className="group items-center py-4 font-sans text-[15px] font-semibold text-heading hover:no-underline hover:text-primary [&>svg:last-child]:hidden">
                {q.question}
                <span aria-hidden className="ml-4 flex size-7 shrink-0 items-center justify-center rounded-full border text-heading transition-transform duration-200 group-data-[state=open]:rotate-45">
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
