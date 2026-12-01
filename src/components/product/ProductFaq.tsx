// The product's own FAQ, like the theme's sections/bh-product-faq: a green-tinted band, split layout (eyebrow
// «FAQ», «Питання та відповіді» and a «Контакти» button on the left, sticky on desktop; the questions as an
// accordion, one open at a time, on the right), plus FAQPage JSON-LD for search. Nothing without questions.
// Server component; uses ui/accordion (Radix), ui/button, next/link and lucide icons.
import type { Product } from '@/payload-types'

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Button } from '@/components/ui/button'
import { ArrowRight, Plus } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

const paragraphs = (text: string) =>
  text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)

export function ProductFaq({ faq }: { faq: Product['faq'] }) {
  const questions = (faq ?? []).filter((q) => q.question && q.answer)
  if (!questions.length) return null

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: questions.map((q) => ({
      '@type': 'Question',
      name: q.question,
      acceptedAnswer: { '@type': 'Answer', text: q.answer },
    })),
  }

  return (
    <section aria-labelledby="product-faq-title" className="bg-secondary py-[var(--section-gap)]">
      <script
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
        type="application/ld+json"
      />
      <div className="container grid gap-8 lg:grid-cols-12 lg:gap-14">
        <div className="lg:sticky lg:top-24 lg:col-span-5 lg:self-start">
          <p className="mb-3 text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">FAQ</p>
          <h2 className="text-3xl leading-[1.1] text-heading md:text-[36px]" id="product-faq-title">
            Питання та відповіді
          </h2>
          <Button asChild className="mt-6 gap-2 bg-transparent" variant="outline">
            <Link href="/contact">
              Контакти
              <ArrowRight className="size-4" />
            </Link>
          </Button>
        </div>

        <Accordion className="border-t border-heading/10 lg:col-span-7" collapsible type="single">
          {questions.map((q, i) => (
            <AccordionItem className="border-b border-heading/10" key={q.id ?? i} value={q.id ?? String(i)}>
              <AccordionTrigger className="group items-center py-4 font-sans text-[15px] font-semibold text-heading hover:text-primary hover:no-underline [&>svg:last-child]:hidden">
                {q.question}
                <span
                  aria-hidden
                  className="ml-4 flex size-7 shrink-0 items-center justify-center rounded-full border border-heading/15 text-heading transition-transform duration-200 group-data-[state=open]:rotate-45"
                >
                  <Plus className="size-3.5" />
                </span>
              </AccordionTrigger>
              <AccordionContent className="pr-12 pb-5 text-[15px] leading-relaxed text-foreground">
                {paragraphs(q.answer).map((p, j) => (
                  <p className="mt-2 first:mt-0" key={j}>
                    {p}
                  </p>
                ))}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  )
}
