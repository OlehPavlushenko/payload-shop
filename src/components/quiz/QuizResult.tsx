// The quiz's answer chip and its result screen (./QuizClient): the answers as chips (a chip goes back to its
// question), the best products for the answers with «чому саме це» (or the AI pick with its line), «Додати все в
// кошик» (products without variants; the others open their page) and the e-mail form that saves the buyer to
// Subscribers (source «quiz», POST /api/subscribers) and shows the promo code. Uses Cart/useAddMany, cartDrawer,
// lib/analytics, formatUAH and lucide icons.
'use client'

import { Check, RotateCcw, Sparkles } from 'lucide-react'
import Link from 'next/link'
import React, { useState } from 'react'

import { openCartDrawer } from '@/components/Cart/cartDrawer'
import { useAddMany } from '@/components/Cart/useAddMany'
import { track } from '@/lib/analytics'
import { formatUAH } from '@/lib/currency'
import type { QuizProduct } from '@/lib/quiz'
import { sizedImage } from '@/utilities/sizedImage'

/** The products shown as the pick, each with its «чому саме це». */
export type Shown = (QuizProduct & { why: string })[]

// One given answer: a quiet chip with a tick; a click goes back to that question
export function AnswerChip({ label, onClick }: { label?: string; onClick: () => void }) {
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

export function Result({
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
              <span className="relative size-20 shrink-0 overflow-hidden rounded-lg bg-muted">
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

export function EmailPromo({ code, text }: { code: string; text: string }) {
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
              className="h-12 w-full rounded-lg sm:flex-1 border border-input bg-card px-4 text-base focus:border-primary focus:outline-none aria-invalid:border-sale aria-invalid:focus-visible:ring-sale/40"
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
