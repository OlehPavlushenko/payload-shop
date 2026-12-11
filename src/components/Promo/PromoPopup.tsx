// «−10% на перше замовлення» promo popup (the theme's bh-promo-popup): eyebrow, heading, text, an email form
// (POST /api/subscribers → the Subscribers collection; an email that is already there counts as subscribed),
// a note, and «Хіти продажів» product cards. After signing up: the thank-you text, the code (PRIVIT10) as a
// dashed chip, «Код застосовано до кошика» (saveDiscountCode from lib/discount) and «До кошика» (opens the cart
// drawer). The error line takes the note's place, so the form never moves. Opening rules: usePopupTrigger.
'use client'

import { ShoppingBag } from 'lucide-react'
import React, { useId, useState } from 'react'

import { openCartDrawer } from '@/components/Cart/cartDrawer'
import { ProductCard } from '@/themes/active/ProductCard'
import { type ProductCardData } from '@/components/ProductCard'
import { saveDiscountCode } from '@/lib/discount'
import type { Promo } from '@/payload-types'
import { renderEmphasis } from '@/utilities/emphasis'

import { CodeChip, PopupDialog } from './PopupDialog'
import { SUBSCRIBED_KEY, store, usePopupTrigger } from './usePopupTrigger'

type Props = {
  settings: NonNullable<Promo['popup']>
  products: ProductCardData[]
}

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

export function PromoPopup({ settings, products }: Props) {
  const { open, close } = usePopupTrigger('promo', settings.triggers ?? {}, !!settings.enabled)
  const [state, setState] = useState<'idle' | 'sending' | 'new' | 'already'>('idle')
  const [error, setError] = useState('')
  const titleId = useId()
  const code = settings.discountCode?.trim().toUpperCase() || ''

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const input = e.currentTarget.elements.namedItem('email') as HTMLInputElement
    const email = input.value.trim()
    if (!EMAIL.test(email)) {
      setError('Введіть правильний email.')
      input.focus()
      return
    }
    setError('')
    setState('sending')
    try {
      const res = await fetch('/api/subscribers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, source: 'popup' }),
      })
      // 400 for a valid email = the unique index: already subscribed.
      if (!res.ok && res.status !== 400) throw new Error()
      store.set(SUBSCRIBED_KEY, '1')
      if (code) saveDiscountCode(code)
      setState(res.ok ? 'new' : 'already')
    } catch {
      setState('idle')
      setError('Щось пішло не так. Спробуйте ще раз за хвилину.')
    }
  }

  const done = state === 'new' || state === 'already'

  return (
    <PopupDialog className="w-[min(92vw,560px)]" labelledBy={titleId} onClose={close} open={open}>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 p-6 pt-8 sm:p-9">
        <div className="pr-10">
          {settings.eyebrow && (
            <p className="text-xs font-bold tracking-[0.08em] text-sale uppercase">
              {settings.eyebrow}
            </p>
          )}
          <h2 className="mt-2 text-[26px] leading-[1.1] text-balance sm:text-[30px]" id={titleId}>
            {settings.heading?.replace(/ (на|і|й|та|з|в|у|до) /g, ' $1\u00a0')}
          </h2>
          {settings.text && <p className="mt-3 text-muted-foreground">{settings.text}</p>}
        </div>

        {done ? (
          <div className="grid gap-3 rounded-[16px] bg-secondary p-5 text-heading" role="status">
            <p>
              {renderEmphasis(
                (state === 'new' ? settings.successText : settings.alreadyText) ?? '',
              )}
            </p>
            {code && (
              <>
                <CodeChip code={code} />
                <p className="text-sm text-primary">Код застосовано до кошика.</p>
              </>
            )}
            <button
              className="inline-flex h-12 items-center justify-center gap-2 rounded-(--btn-radius) bg-primary px-6 font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
              onClick={() => {
                close()
                openCartDrawer()
              }}
              type="button"
            >
              <ShoppingBag aria-hidden className="size-4" />
              До кошика
            </button>
          </div>
        ) : (
          <form className="grid gap-2" noValidate onSubmit={onSubmit}>
            <div className="flex flex-col gap-2 min-[480px]:flex-row">
              <input
                aria-describedby={`${titleId}-msg`}
                aria-invalid={!!error}
                aria-label={settings.placeholder || 'Ваш email'}
                aria-required
                autoComplete="email"
                inputMode="email"
                className="h-12 w-full min-w-0 shrink-0 rounded-(--radius) border border-input bg-card px-4 text-heading placeholder:text-muted-foreground focus:border-primary focus:outline-none aria-invalid:border-sale min-[480px]:flex-1"
                name="email"
                placeholder={settings.placeholder || 'Ваш email'}
                required
                type="email"
              />
              <button
                aria-busy={state === 'sending'}
                className="h-12 shrink-0 rounded-(--btn-radius) bg-sale px-6 font-semibold text-white transition-colors hover:bg-[#a33a3c] disabled:opacity-70"
                disabled={state === 'sending'}
                type="submit"
              >
                {settings.buttonLabel || 'Підписатися'}
              </button>
            </div>
            {/* The error takes the note's place: one grid cell, nothing below moves. */}
            <div className="grid text-xs leading-5" id={`${titleId}-msg`}>
              <p
                className={
                  error ? 'invisible [grid-area:1/1]' : '[grid-area:1/1] text-muted-foreground'
                }
              >
                {settings.note}
              </p>
              <p className="text-destructive [grid-area:1/1]" role="alert">
                {error}
              </p>
            </div>
          </form>
        )}

        {products.length > 0 && (
          <section aria-label={settings.productsHeading || 'Товари'} className="mt-2">
            {settings.productsHeading && (
              <p className="mb-3 text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">
                {settings.productsHeading}
              </p>
            )}
            <ul className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-1 scrollbar-thin">
              {products.map((p) => (
                <li key={p.id} className="w-[calc((100%-0.75rem)/2)] shrink-0 snap-start">
                  <ProductCard plain priority product={p} sizes="(max-width: 600px) 45vw, 240px" />
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </PopupDialog>
  )
}
