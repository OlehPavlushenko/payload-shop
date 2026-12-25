// «Підбір за 30 секунд» (client, /quiz): a start card, then one question per screen (big answer tiles, a progress
// bar, «Назад»; a picked tile shows its tick for a moment before the next question, the last answer shows «Підбираємо…»;
// the answers given so far stay above the question as chips, a chip goes back to its question; an answer no product
// fits after the earlier ones is not offered, lib/quiz answersThatFit), then the result
// (the answers again, as chips): the best products for the answers (lib/quiz rankProducts) with «чому саме це»,
// «Додати все в кошик» (products without variants; the others open their page), and an e-mail form that saves the
// buyer to Subscribers (source «quiz», POST /api/subscribers) and shows the promo code. The card keeps one height
// across the steps, so nothing jumps. With `ai` (app quizAi) the last answer also asks POST /next/quiz/ai: the screen
// stays on «ШІ підбирає…» until the answer (at most AI_WAIT_MS), then the AI pick with its line about the pick and «чому
// саме вам» per product; no answer in time or a failed one = the rule-based pick (a late answer is ignored, so the
// result never swaps under the buyer). The chips and the result screen: ./QuizResult.
'use client'

import { ArrowLeft, Check, LoaderCircle, Sparkles } from 'lucide-react'
import React, { useEffect, useMemo, useState } from 'react'

import { answersThatFit, rankProducts, type QuizAnswer, type QuizProduct } from '@/lib/quiz'
import { sizedImage } from '@/utilities/sizedImage'
import { cn } from '@/utilities/cn'

import { AnswerChip, Result, type Shown } from './QuizResult'

const AI_WAIT_MS = 12_000

type AiPick = { key: string; summary: string; picks: { slug: string; why: string }[] }

type Props = {
  /** The AI pick is on (lib/ai/quiz.server quizAiOn). */
  ai?: boolean
  title: string
  intro: string
  questions: { question: string; answers: QuizAnswer[] }[]
  products: QuizProduct[]
  results: number
  promoCode: string
  promoText: string
}

export function QuizClient({
  ai = false,
  title,
  intro,
  questions,
  products,
  results,
  promoCode,
  promoText,
}: Props) {
  const [step, setStep] = useState(-1) // -1 start, questions.length = result
  const [picked, setPicked] = useState<number[]>([])
  const [aiPick, setAiPick] = useState<AiPick | null>(null)
  const done = step >= questions.length
  const answers = useMemo(
    () => picked.map((a, i) => questions[i]?.answers[a]).filter((a): a is QuizAnswer => !!a),
    [picked, questions],
  )
  // Answers of this question that still lead to some product after the earlier answers (lib/quiz answersThatFit)
  const offered = useMemo(
    () =>
      step >= 0 && step < questions.length
        ? answersThatFit(products, answers.slice(0, step), questions[step].answers)
        : [],
    [step, questions, products, answers],
  )
  // The AI pick for exactly these answers, else the rules
  const shown = useMemo((): { list: Shown; summary: string | null } => {
    if (!done) return { list: [], summary: null }
    if (aiPick && aiPick.key === picked.join('.')) {
      const bySlug = new Map(products.map((p) => [p.slug, p]))
      const list = aiPick.picks.flatMap((x) => {
        const p = bySlug.get(x.slug)
        return p ? [{ ...p, why: x.why }] : []
      })
      if (list.length >= 2)
        return { list, summary: aiPick.summary || 'Підібрали за вашими відповідями.' }
    }
    return { list: rankProducts(products, answers, results), summary: null }
  }, [done, aiPick, picked, products, answers, results])

  // The picked tile shows its tick for a moment, then the next question (or «Підбираємо…» before the result;
  // with the AI on, until its answer or AI_WAIT_MS)
  const [pending, setPending] = useState(false)
  const last = step === questions.length - 1
  useEffect(() => {
    if (!pending) return
    let alive = true
    let late = false
    const next = () => alive && (setPending(false), setStep((s) => s + 1))
    if (!last) {
      const t = window.setTimeout(next, 450)
      return () => window.clearTimeout(t)
    }
    const key = picked.join('.')
    const sleep = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms))
    const asked = !ai
      ? Promise.resolve()
      : fetch('/next/quiz/ai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ answers: picked }),
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((j: Omit<AiPick, 'key'> | null) => {
            if (alive && !late && j?.picks) setAiPick({ key, summary: j.summary, picks: j.picks })
          })
          .catch(() => {})
    void Promise.all([
      sleep(1100),
      Promise.race([asked, sleep(AI_WAIT_MS).then(() => void (late = true))]),
    ]).then(next)
    return () => {
      alive = false
    }
  }, [pending, last, ai, picked])
  const choose = (i: number) => {
    if (pending) return
    setPicked([...picked.slice(0, step), i])
    setPending(true)
  }
  const goTo = (s: number) => {
    setPending(false)
    setStep(s)
  }
  // What the buyer answered before this step
  const before = picked
    .slice(0, Math.max(0, step))
    .map((a, i) => ({ step: i, label: questions[i]?.answers[a]?.label }))

  return (
    <section aria-labelledby="quiz-title" className="mx-auto grid max-w-220 gap-6">
      <div className="grid gap-2 text-center">
        <p className="inline-flex items-center justify-center gap-2 text-sm font-semibold text-primary">
          <Sparkles aria-hidden className="size-4" /> Персональна добірка
        </p>
        <h1
          className="text-[clamp(2rem,1.5rem+2vw,2.75rem)] leading-tight text-heading"
          id="quiz-title"
        >
          {title}
        </h1>
      </div>

      <div className="min-h-152.5 rounded-[calc(var(--radius)*1.6)] border bg-card sm:min-h-[450px] p-5 shadow-[0_20px_50px_-30px_rgb(20_40_20/0.35)] sm:p-8">
        {step === -1 && (
          <div className="grid h-full content-center justify-items-center gap-5 py-10 text-center">
            {/* What the quiz picks from: three of the shop's photos */}
            <div aria-hidden className="mb-3 flex -space-x-5">
              {products
                .filter((p) => p.image)
                .slice(0, 3)
                .map((p) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    alt=""
                    className="size-28 rounded-full border-4 border-card object-cover sm:size-32"
                    key={p.id}
                    src={sizedImage(p.image!, 256)}
                  />
                ))}
            </div>
            <p className="max-w-[46ch] text-lg text-foreground">{intro}</p>
            <p className="text-sm text-muted-foreground">
              {questions.length}{' '}
              {questions.length === 1 ? 'питання' : questions.length < 5 ? 'питання' : 'питань'} ·
              без реєстрації
            </p>
            <button
              className="h-12 rounded-(--btn-radius) bg-primary px-8 font-semibold text-primary-foreground hover:bg-primary-hover"
              onClick={() => setStep(0)}
              type="button"
            >
              Почати
            </button>
          </div>
        )}

        {step >= 0 && !done && (
          <div className="grid gap-6">
            <div className="flex items-center gap-3">
              <button
                aria-label="Назад"
                className="grid size-10 place-items-center rounded-full border text-heading hover:border-heading disabled:invisible"
                disabled={step === 0}
                onClick={() => goTo(step - 1)}
                type="button"
              >
                <ArrowLeft className="size-4" />
              </button>
              <div aria-hidden className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                <span
                  className="block h-full rounded-full bg-primary transition-[width] duration-300"
                  style={{ width: `${((step + 1) / questions.length) * 100}%` }}
                />
              </div>
              <span className="w-12 text-right text-sm text-muted-foreground tabular-nums">
                {step + 1}/{questions.length}
              </span>
            </div>
            {/* The answers so far: one line of a fixed height that scrolls sideways when full, so the question never
                moves down from step to step; a hint on the first step */}
            <div className="-mb-2 flex h-8 items-center gap-2 overflow-x-auto scrollbar-none">
              {before.length ? (
                before.map((b) => (
                  <AnswerChip key={b.step} label={b.label} onClick={() => goTo(b.step)} />
                ))
              ) : (
                <p className="text-sm whitespace-nowrap text-muted-foreground">
                  <span className="sm:hidden">Оберіть один варіант.</span>
                  <span className="max-sm:hidden">
                    Оберіть один варіант — далі все підлаштуємо під вас.
                  </span>
                </p>
              )}
            </div>
            {/* Two lines kept on phones, so the tiles stay put whether the question is one line or two */}
            <h2
              className="min-h-16 text-2xl font-bold text-balance text-heading sm:min-h-0"
              aria-live="polite"
            >
              {pending && last ? (
                <span className="inline-flex items-center gap-2 text-primary max-sm:text-lg">
                  <LoaderCircle aria-hidden className="size-5 animate-spin" />{' '}
                  {ai ? 'ШІ підбирає добірку під вас…' : 'Підбираємо добірку…'}
                </span>
              ) : (
                questions[step].question
              )}
            </h2>
            <ul className={cn('grid gap-3 sm:grid-cols-2', pending && 'pointer-events-none')}>
              {questions[step].answers.map((a, i) => {
                if (!offered[i]) return null
                const on = picked[step] === i
                return (
                  <li className="sm:last:odd:col-span-2" data-floating-avoid="" key={a.label}>
                    <button
                      aria-pressed={on}
                      className={cn(
                        'flex min-h-16 w-full items-center gap-3 rounded-[calc(var(--radius)*1.2)] border px-4 py-3 text-left text-base font-medium text-heading transition-colors',
                        on
                          ? 'border-primary bg-primary/10'
                          : 'bg-background hover:border-primary/60',
                        pending && !on && 'opacity-50',
                      )}
                      onClick={() => choose(i)}
                      type="button"
                    >
                      <span
                        className={cn(
                          'grid size-6 shrink-0 place-items-center rounded-full border transition-colors',
                          on ? 'border-primary bg-primary text-primary-foreground' : 'border-input',
                        )}
                      >
                        {on && <Check className="size-3.5" />}
                      </span>
                      {a.label}
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        )}

        {done && (
          <Result
            answers={before.map((b) => ({ ...b, onClick: () => goTo(b.step) }))}
            promoCode={promoCode}
            promoText={promoText}
            byAi={shown.summary ?? false}
            ranked={shown.list}
            restart={() => (setPicked([]), goTo(0))}
          />
        )}
      </div>
    </section>
  )
}
