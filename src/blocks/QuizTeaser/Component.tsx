// «Підбір (квіз)» block: a soft green band inviting to the quiz (/quiz) — three sample answer chips as a hint of what
// is inside, the heading, text and the button; the picture on the right when set. Hidden while the quiz is
// switched off. Uses the cached Quiz global, components/Media, next/link.
import { ArrowRight, Sparkles } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

import { Media } from '@/components/Media'
import type { QuizTeaserBlock as Props } from '@/payload-types'
import { getCachedGlobal } from '@/utilities/getGlobals'

export const QuizTeaserBlock: React.FC<Props> = async ({ heading, text, buttonLabel, image }) => {
  const quiz = await getCachedGlobal('quiz', 0)()
  if (!quiz?.enabled || !quiz.questions?.length) return null
  const chips = (quiz.questions[0]?.answers ?? []).slice(0, 4).map((a) => a.label)
  return (
    <div className="container">
      <div className="grid items-center gap-6 overflow-hidden rounded-[calc(var(--radius)*2)] bg-secondary p-6 sm:p-10 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="grid gap-4">
          <p className="inline-flex items-center gap-2 text-sm font-semibold text-primary">
            <Sparkles aria-hidden className="size-4" /> {quiz.title}
          </p>
          <h2 className="text-[clamp(1.75rem,1.3rem+1.6vw,2.5rem)] leading-tight text-heading">{heading}</h2>
          {text && <p className="max-w-[52ch] text-foreground">{text}</p>}
          <div>
            <Link className="inline-flex h-12 items-center gap-2 rounded-[var(--radius)] bg-primary px-6 font-semibold text-primary-foreground hover:bg-primary-hover" href="/quiz">
              {buttonLabel || 'Пройти підбір'} <ArrowRight aria-hidden className="size-4" />
            </Link>
          </div>
        </div>
        {image && typeof image === 'object' ? (
          <div className="relative aspect-[4/3] overflow-hidden rounded-[calc(var(--radius)*1.4)]">
            <Media fill imgClassName="object-cover" resource={image} size="(min-width: 768px) 40vw, 100vw" />
          </div>
        ) : (
          <div aria-hidden className="grid gap-2.5 rounded-[calc(var(--radius)*1.4)] bg-card p-5 shadow-sm">
            <p className="font-semibold text-heading">{quiz.questions[0]?.question}</p>
            {chips.map((c, i) => (
              <span className={`rounded-[var(--radius)] border px-4 py-3 text-sm ${i === 1 ? 'border-primary bg-primary/10 font-medium text-heading' : 'bg-background'}`} key={c}>
                {c}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
