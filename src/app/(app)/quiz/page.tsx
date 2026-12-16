// /quiz — «Підбір за 30 секунд»: the questions from the Quiz global and a compact list of the published products
// (price, filter fields, rating, photo) for the ranking in the browser (components/quiz/QuizClient, lib/quiz).
// `ai` = the AI pick is on (lib/ai/quiz.server). A switched-off quiz (or the «quiz» feature off, lib/features) is a 404. Uses the Payload Local API and the cached global.
import configPromise from '@payload-config'
import type { Metadata } from 'next'

import { staticPageMeta } from '@/lib/seo'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { QuizClient } from '@/components/quiz/QuizClient'
import type { QuizProduct } from '@/lib/quiz'
import type { Media } from '@/payload-types'
import { quizAiOn } from '@/lib/ai/quiz.server'
import { featureOn } from '@/lib/features'
import { getCachedGlobal } from '@/utilities/getGlobals'

export default async function QuizPage() {
  if (!featureOn('quiz')) notFound()
  const quiz = await getCachedGlobal('quiz', 0)()
  if (!quiz?.enabled || !quiz.questions?.length) notFound()
  const payload = await getPayload({ config: configPromise })
  const { docs } = await payload.find({
    collection: 'products',
    where: { _status: { equals: 'published' } },
    pagination: false,
    depth: 0,
    overrideAccess: false,
    select: {
      title: true,
      slug: true,
      gallery: true,
      priceInUAH: true,
      compareAtPriceInUAH: true,
      purpose: true,
      form: true,
      features: true,
      ratingAvg: true,
      enableVariants: true,
    },
  })
  // The first photos, read in one query (urls by media id)
  const firstId = (p: (typeof docs)[number]) => {
    const img = p.gallery?.[0]?.image
    return typeof img === 'object' ? img?.id : img
  }
  const mediaIds = docs.map(firstId).filter((x): x is number => !!x)
  const { docs: media } = await payload.find({
    collection: 'media',
    overrideAccess: true,
    where: { id: { in: mediaIds } },
    pagination: false,
    depth: 0,
    select: { url: true, filename: true },
  })
  const urlOf = new Map(media.map((m) => [m.id, (m as Media).url ?? null]))
  const products: QuizProduct[] = docs.map((p) => {
    const mid = firstId(p)
    return {
      id: p.id,
      title: p.title,
      slug: p.slug ?? '',
      image: mid ? (urlOf.get(mid) ?? null) : null,
      price: p.priceInUAH ?? 0,
      old: p.compareAtPriceInUAH ?? null,
      purpose: (p.purpose ?? []) as string[],
      form: p.form ?? null,
      features: (p.features ?? []) as string[],
      rating: p.ratingAvg ?? 0,
      variants: !!p.enableVariants,
    }
  })

  return (
    <div className="sec">
      <div className="container">
        <QuizClient
          ai={await quizAiOn(payload, quiz)}
          intro={quiz.intro ?? ''}
          products={products}
          promoCode={quiz.promoCode ?? ''}
          promoText={quiz.promoText ?? ''}
          questions={(quiz.questions ?? []).map((q) => ({
            question: q.question,
            answers: (q.answers ?? []).map((a) => ({
              label: a.label,
              purposes: a.purposes ?? [],
              forms: a.forms ?? [],
              features: a.features ?? [],
              maxPrice: a.maxPrice ?? null,
            })),
          }))}
          results={quiz.results ?? 4}
          title={quiz.title ?? 'Підбір за 30 секунд'}
        />
      </div>
    </div>
  )
}

export const generateMetadata = (): Promise<Metadata> =>
  staticPageMeta(
    '/quiz',
    'Підбір за 30 секунд',
    'Дайте відповідь на кілька питань — і отримайте добірку продуктів під ваші цілі.',
  )
