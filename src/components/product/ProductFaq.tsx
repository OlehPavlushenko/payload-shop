// The product's own FAQ, the same look as the home page's and a category's FAQ: a beige rounded card (.sec--card)
// with blocks/Faq inside — eyebrow «FAQ», «Питання та відповіді», the «Консультант на зв'язку» card (Telegram /
// Viber, «Усі контакти») on the left, the questions as an accordion on the right — plus FAQPage JSON-LD for
// search. Nothing without questions. Server component; uses blocks/Faq.
import type { Product } from '@/payload-types'

import { FaqBlock } from '@/blocks/Faq/Component'
import React from 'react'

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
    <div className="sec sec--card bg-secondary" data-section="faq">
      <script
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
        type="application/ld+json"
      />
      <FaqBlock
        background="card"
        blockType="faq"
        buttonLabel="Контакти"
        buttonUrl="/contact"
        eyebrow="FAQ"
        heading="Питання та відповіді"
        layout="split"
        questions={questions.map((q, i) => ({
          id: q.id ?? String(i),
          question: q.question,
          answer: q.answer,
        }))}
        text="Не знайшли відповіді? Напишіть нам — підкажемо."
      />
    </div>
  )
}
