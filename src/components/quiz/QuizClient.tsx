// «Підбір за 30 секунд» (client, /quiz): a start card, then one question per screen (big answer tiles, a progress
// bar, «Назад»), then the result: the best products for the answers (lib/quiz rankProducts) with «чому саме це»,
// «Додати все в кошик» (products without variants; the others open their page), and an e-mail form that saves the
// buyer to Subscribers (source «quiz», POST /api/subscribers) and shows the promo code. The card keeps one height
// across the steps, so nothing jumps. Uses Cart/useAddMany, formatUAH and cartDrawer.
'use client'

import { ArrowLeft, Check, RotateCcw, Sparkles } from 'lucide-react'
import Link from 'next/link'
import React, { useMemo, useState } from 'react'

import { openCartDrawer } from '@/components/Cart/cartDrawer'
import { useAddMany } from '@/components/Cart/useAddMany'
import { track } from '@/lib/analytics'
import { formatUAH } from '@/lib/currency'
import { rankProducts, type QuizAnswer, type QuizProduct } from '@/lib/quiz'
import { cn } from '@/utilities/cn'

type Props = {
  title: string
  intro: string
  questions: { question: string; answers: QuizAnswer[] }[]
  products: QuizProduct[]
  results: number
  promoCode: string
  promoText: string
}

export function QuizClient({ title, intro, questions, products, results, promoCode, promoText }: Props) {
  const [step, setStep] = useState(-1) // -1 start, questions.length = result
  const [picked, setPicked] = useState<number[]>([])
  const done = step >= questions.length
  const answers = useMemo(() => picked.map((a, i) => questions[i]?.answers[a]).filter((a): a is QuizAnswer => !!a), [picked, questions])
  const ranked = useMemo(() => (done ? rankProducts(products, answers, results) : []), [done, products, answers, results])

  const choose = (i: number) => {
    const next = [...picked.slice(0, step), i]
    setPicked(next)
    setStep(step + 1)
  }

  return (
    <section aria-labelledby="quiz-title" className="mx-auto grid max-w-[880px] gap-6">
      <div className="grid gap-2 text-center">
        <p className="inline-flex items-center justify-center gap-2 text-sm font-semibold text-primary">
          <Sparkles aria-hidden className="size-4" /> Персональна добірка
        </p>
        <h1 className="text-[clamp(2rem,1.5rem+2vw,2.75rem)] leading-tight text-heading" id="quiz-title">
          {title}
        </h1>
      </div>

      <div className="min-h-[560px] rounded-[calc(var(--radius)*1.6)] border bg-card sm:min-h-[440px] p-5 shadow-[0_20px_50px_-30px_rgb(20_40_20/0.35)] sm:p-8">
        {step === -1 && (
          <div className="grid h-full content-center justify-items-center gap-5 py-10 text-center">
            <p className="max-w-[46ch] text-lg text-foreground">{intro}</p>
            <p className="text-sm text-muted-foreground">
              {questions.length} {questions.length === 1 ? 'питання' : questions.length < 5 ? 'питання' : 'питань'} · без реєстрації
            </p>
            <button className="h-12 rounded-[var(--radius)] bg-primary px-8 font-semibold text-primary-foreground hover:bg-primary-hover" onClick={() => setStep(0)} type="button">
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
                onClick={() => setStep(step - 1)}
                type="button"
              >
                <ArrowLeft className="size-4" />
              </button>
              <div aria-hidden className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                <span className="block h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${((step + 1) / questions.length) * 100}%` }} />
              </div>
              <span className="w-12 text-right text-sm text-muted-foreground tabular-nums">
                {step + 1}/{questions.length}
              </span>
            </div>
            <h2 className="text-2xl font-bold text-heading" aria-live="polite">
              {questions[step].question}
            </h2>
            <ul className="grid gap-3 sm:grid-cols-2">
              {questions[step].answers.map((a, i) => {
                const on = picked[step] === i
                return (
                  <li key={a.label}>
                    <button
                      aria-pressed={on}
                      className={cn(
                        'flex min-h-16 w-full items-center gap-3 rounded-[calc(var(--radius)*1.2)] border px-4 py-3 text-left text-base font-medium text-heading transition-colors',
                        on ? 'border-primary bg-primary/10' : 'bg-background hover:border-primary/60',
                      )}
                      onClick={() => choose(i)}
                      type="button"
                    >
                      <span className={cn('grid size-6 shrink-0 place-items-center rounded-full border', on ? 'border-primary bg-primary text-primary-foreground' : 'border-input')}>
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

        {done && <Result promoCode={promoCode} promoText={promoText} ranked={ranked} restart={() => (setPicked([]), setStep(0))} />}
      </div>
    </section>
  )
}

function Result({ ranked, promoCode, promoText, restart }: { ranked: ReturnType<typeof rankProducts>; promoCode: string; promoText: string; restart: () => void }) {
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
        <p className="text-lg text-heading">Під ці відповіді нічого не знайшли — спробуйте інший варіант.</p>
        <button className="inline-flex h-11 items-center gap-2 rounded-[var(--radius)] border px-5 font-medium text-heading" onClick={restart} type="button">
          <RotateCcw className="size-4" /> Пройти ще раз
        </button>
      </div>
    )
  }

  const total = simple.reduce((s, p) => s + p.price, 0)
  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-heading">Ваша добірка</h2>
          <p className="text-sm text-muted-foreground">Підібрали за вашими відповідями</p>
        </div>
        <button className="inline-flex h-10 items-center gap-2 text-sm font-medium text-primary hover:underline" onClick={restart} type="button">
          <RotateCcw className="size-4" /> Пройти ще раз
        </button>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2">
        {ranked.map((p) => (
          <li key={p.id}>
            <Link className="group flex gap-3 rounded-[calc(var(--radius)*1.2)] border bg-background p-3 transition-colors hover:border-primary/60" href={`/products/${p.slug}`}>
              <span className="relative size-20 shrink-0 overflow-hidden rounded-[var(--radius)] bg-muted">
                {p.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img alt="" className="size-full object-cover" loading="lazy" src={p.image} />
                )}
              </span>
              <span className="grid min-w-0 content-start gap-1">
                <span className="line-clamp-2 font-semibold text-heading group-hover:text-primary">{p.title}</span>
                {p.why && <span className="text-xs text-primary">Чому: {p.why}</span>}
                <span className="text-sm font-semibold text-heading tabular-nums">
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
          className="h-12 rounded-[var(--radius)] bg-primary px-6 font-semibold text-primary-foreground tabular-nums hover:bg-primary-hover disabled:opacity-70"
          disabled={adding !== 'idle'}
          onClick={addAll}
          type="button"
        >
          {adding === 'done' ? 'Додано в кошик ✓' : adding === 'busy' ? `Додаємо ${added + 1} з ${simple.length}…` : `Додати все в кошик — ${formatUAH(total)}`}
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
    await fetch('/api/subscribers', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: email.trim().toLowerCase(), source: 'quiz' }) }).catch(() => {})
    setState('done')
  }
  return (
    <div className="rounded-[calc(var(--radius)*1.2)] bg-secondary p-4 sm:p-5">
      {state === 'done' ? (
        <p className="flex flex-wrap items-center gap-2 text-heading" role="status">
          Ваш промокод: <b className="rounded-md border border-dashed border-primary bg-card px-3 py-1 font-mono tracking-wider text-primary">{code}</b>
          <span className="text-sm text-muted-foreground">— введіть його в кошику.</span>
        </p>
      ) : (
        <form className="grid gap-3" noValidate onSubmit={submit}>
          <p className="font-medium text-heading">{text}</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              aria-describedby="quiz-email-msg"
              aria-invalid={state === 'error' || undefined}
              aria-label="Email"
              aria-required
              autoComplete="email"
              className="h-12 flex-1 rounded-[var(--radius)] border border-input bg-card px-4 text-base focus:border-primary focus:outline-none aria-invalid:border-sale"
              inputMode="email"
              onChange={(e) => (setEmail(e.target.value), setState('idle'))}
              placeholder="Ваш email"
              type="email"
              value={email}
            />
            <button className="relative h-12 rounded-[var(--radius)] bg-heading px-6 font-semibold text-background hover:bg-primary-hover disabled:opacity-70" disabled={state === 'busy'} type="submit">
              <span className={state === 'busy' ? 'invisible' : undefined}>Отримати код</span>
              {state === 'busy' && <span className="absolute inset-0 grid place-items-center">Надсилаємо…</span>}
            </button>
          </div>
          <p aria-live="polite" className="min-h-5 text-sm text-destructive" id="quiz-email-msg">{state === 'error' ? 'Вкажіть правильний email, напр. name@gmail.com.' : ''}</p>
        </form>
      )}
    </div>
  )
}
