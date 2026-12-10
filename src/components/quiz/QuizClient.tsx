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
// result never swaps under the buyer). Uses Cart/useAddMany, formatUAH and cartDrawer.
'use client'

import { ArrowLeft, Check, LoaderCircle, RotateCcw, Sparkles } from 'lucide-react'
import Link from 'next/link'
import React, { useEffect, useMemo, useState } from 'react'

import { openCartDrawer } from '@/components/Cart/cartDrawer'
import { useAddMany } from '@/components/Cart/useAddMany'
import { track } from '@/lib/analytics'
import { formatUAH } from '@/lib/currency'
import { answersThatFit, rankProducts, type QuizAnswer, type QuizProduct } from '@/lib/quiz'
import { cn } from '@/utilities/cn'
import { sizedImage } from '@/utilities/sizedImage'

const AI_WAIT_MS = 12_000

type AiPick = { key: string; summary: string; picks: { slug: string; why: string }[] }
type Shown = (QuizProduct & { why: string })[]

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

// One given answer: a quiet chip with a tick; a click goes back to that question
function AnswerChip({ label, onClick }: { label?: string; onClick: () => void }) {
  if (!label) return null
  return (
    <button
      className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full bg-primary/10 px-3 text-xs font-medium whitespace-nowrap text-primary transition-colors hover:bg-primary/15 sm:h-8 sm:text-sm"
      onClick={onClick}
      title="Змінити відповідь"
      type="button"
    >
      <Check aria-hidden className="size-3.5" />
      {label}
    </button>
  )
}

function Result({
  ranked,
  byAi,
  answers,
  promoCode,
  promoText,
  restart,
}: {
  ranked: Shown
  byAi: string | false
  answers: { step: number; label?: string; onClick: () => void }[]
  promoCode: string
  promoText: string
  restart: () => void
}) {
  const addMany = useAddMany()
  const [adding, setAdding] = useState<'idle' | 'busy' | 'done'>('idle')
  const [added, setAdded] = useState(0)
  const simple = ranked.filter((p) => !p.variants)

  const addAll = async () => {
    setAdding('busy')
    try {
      await addMany(
        simple.map((p) => ({ product: p.id })),
        (n) => setAdded(n),
      )
      for (const p of simple) track('cart', p.id)
      setAdding('done')
      openCartDrawer()
    } catch {
      setAdding('idle')
    }
  }

  if (!ranked.length) {
    return (
      <div className="grid content-center justify-items-center gap-4 py-12 text-center">
        <p className="text-lg text-heading">
          Під ці відповіді нічого не знайшли — спробуйте інший варіант.
        </p>
        <button
          className="inline-flex h-11 items-center gap-2 rounded-(--btn-radius) border px-5 font-medium text-heading"
          onClick={restart}
          type="button"
        >
          <RotateCcw className="size-4" /> Пройти ще раз
        </button>
      </div>
    )
  }

  const total = simple.reduce((s, p) => s + p.price, 0)
  return (
    <div className="grid gap-6">
      <div className="grid gap-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="flex flex-wrap items-center gap-x-3 gap-y-1 text-2xl font-bold text-heading">
              Ваша добірка
              {byAi && (
                <span className="inline-flex h-6 items-center gap-1 rounded-full bg-primary/10 px-2.5 text-xs font-semibold text-primary">
                  <Sparkles aria-hidden className="size-3.5" /> Підібрано ШІ
                </span>
              )}
            </h2>
          </div>
          {/* A round icon button on phones, with its words from sm */}
          <button
            aria-label="Пройти ще раз"
            className="inline-flex size-10 shrink-0 items-center justify-center gap-2 rounded-full border text-sm font-medium text-primary hover:border-primary sm:h-10 sm:w-auto sm:rounded-none sm:border-0 sm:hover:underline"
            onClick={restart}
            type="button"
          >
            <RotateCcw aria-hidden className="size-4" />{' '}
            <span className="max-sm:sr-only">Пройти ще раз</span>
          </button>
        </div>
        <p className="-mt-2 text-sm text-muted-foreground">
          {byAi || 'Підібрали за вашими відповідями:'}
        </p>
        <div className="flex h-8 items-center gap-2 overflow-x-auto scrollbar-none max-sm:[mask-image:linear-gradient(to_right,black_85%,transparent)]">
          {answers.map((a) => (
            <AnswerChip key={a.step} label={a.label} onClick={a.onClick} />
          ))}
        </div>
      </div>
      <ul className="grid gap-3 lg:grid-cols-2">
        {ranked.map((p) => (
          <li className="grid" key={p.id}>
            <Link
              className="group flex h-full min-h-29.5 gap-3 rounded-[calc(var(--radius)*1.2)] border bg-background p-3 transition-colors hover:border-primary/60"
              href={`/products/${p.slug}`}
            >
              <span className="relative size-20 shrink-0 overflow-hidden rounded-(--radius) bg-muted">
                {p.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    alt=""
                    className="size-full object-cover"
                    loading="lazy"
                    src={sizedImage(p.image, 384)}
                  />
                )}
              </span>
              <span className="flex min-w-0 flex-col gap-1">
                <span className="line-clamp-3 font-semibold text-pretty text-heading group-hover:text-primary">
                  {p.title.replace(/(\S)-(\S)/g, '$1\u2011$2')}
                </span>
                {p.why && (
                  <span className="text-xs leading-snug text-primary">
                    {byAi ? 'Чому саме вам: ' : 'Чому: '}
                    {p.why}
                  </span>
                )}
                <span className="mt-auto text-sm font-semibold text-heading tabular-nums">
                  {p.variants ? 'від ' : ''}
                  {formatUAH(p.price)}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {simple.length > 1 && (
        <button
          className="h-12 rounded-(--btn-radius) bg-primary px-6 font-semibold text-primary-foreground tabular-nums hover:bg-primary-hover disabled:opacity-70"
          disabled={adding !== 'idle'}
          onClick={addAll}
          type="button"
        >
          {adding === 'done' ? (
            'Додано в кошик ✓'
          ) : adding === 'busy' ? (
            `Додаємо ${added + 1} з ${simple.length}…`
          ) : (
            <>
              <span className="sm:hidden">Усе в кошик</span>
              <span className="max-sm:hidden">Додати все в кошик</span> —{' '}
              <span className="whitespace-nowrap">{formatUAH(total)}</span>
            </>
          )}
        </button>
      )}
      {promoCode && <EmailPromo code={promoCode} text={promoText} />}
    </div>
  )
}

function EmailPromo({ code, text }: { code: string; text: string }) {
  const [email, setEmail] = useState('')
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle')
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setState('error')
    setState('busy')
    // A second sign-up with the same address fails as a duplicate: the code is shown all the same
    await fetch('/api/subscribers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.trim().toLowerCase(), source: 'quiz' }),
    }).catch(() => {})
    setState('done')
  }
  return (
    <div className="rounded-[calc(var(--radius)*1.2)] bg-secondary p-4 pb-2 sm:p-5 sm:pb-2.5">
      {state === 'done' ? (
        <p className="flex flex-wrap items-center gap-2 pb-2 text-heading sm:pb-2.5" role="status">
          Ваш промокод:{' '}
          <b className="rounded-md border border-dashed border-primary bg-card px-3 py-1 font-mono tracking-wider text-primary">
            {code}
          </b>
          <span className="text-sm text-muted-foreground">— введіть його в кошику.</span>
        </p>
      ) : (
        <form className="grid gap-2" noValidate onSubmit={submit}>
          <p className="font-medium text-heading">{text}</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              aria-describedby="quiz-email-msg"
              aria-invalid={state === 'error' || undefined}
              aria-label="Email"
              aria-required
              autoComplete="email"
              className="h-12 w-full rounded-(--radius) sm:flex-1 border border-input bg-card px-4 text-base focus:border-primary focus:outline-none aria-invalid:border-sale aria-invalid:focus-visible:ring-sale/40"
              inputMode="email"
              onChange={(e) => (setEmail(e.target.value), setState('idle'))}
              placeholder="Ваш email"
              type="email"
              value={email}
            />
            <button
              className="relative h-12 rounded-(--btn-radius) bg-heading px-6 font-semibold text-background hover:bg-primary-hover disabled:opacity-70"
              disabled={state === 'busy'}
              type="submit"
            >
              <span className={state === 'busy' ? 'invisible' : undefined}>Отримати код</span>
              {state === 'busy' && (
                <span className="absolute inset-0 grid place-items-center">Надсилаємо…</span>
              )}
            </button>
          </div>
          <p aria-live="polite" className="min-h-5 text-sm text-destructive" id="quiz-email-msg">
            {state === 'error' ? 'Перевірте email' : ''}
          </p>
        </form>
      )}
    </div>
  )
}
