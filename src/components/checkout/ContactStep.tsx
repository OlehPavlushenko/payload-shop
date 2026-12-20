// Step 1 of the checkout, «Контактні дані»: who is signed in (or «Увійдіть»), name, phone (formatted on leaving the
// field), e-mail with «Можливо, gmail.com?» under it (lib/emailTypos; the hint line is always there, nothing moves),
// «Не телефонуйте» and the news consent, and the hidden «company» field that catches bots. Uses ./useCheckoutForm's
// state, ./ui (Step, Field, CheckRow), ui/input, lib/phone formatPhone and the auth provider's user.
'use client'

import Link from 'next/link'
import type { RefObject } from 'react'

import { Input } from '@/components/ui/input'
import { emailSuggestion } from '@/lib/emailTypos'
import { formatPhone } from '@/lib/phone'
import type { User } from '@/payload-types'

import { CheckRow, Field, Step } from './ui'
import type { CheckoutFormState } from './useCheckoutForm'

export function ContactStep({
  honeypot,
  state,
  user,
}: {
  honeypot: RefObject<HTMLInputElement | null>
  state: CheckoutFormState
  user: Pick<User, 'email'> | null | undefined
}) {
  const { form, set, errors } = state
  // «Можливо, gmail.com?» under the e-mail field
  const emailFix = emailSuggestion(form.email)
  return (
    <Step n={1} title="Контактні дані">
      {user ? (
        <p className="text-sm text-muted-foreground">
          Ви увійшли як <b className="text-heading">{user.email}</b>. Замовлення з’явиться у вашому{' '}
          <Link className="text-primary underline underline-offset-2" href="/orders">
            кабінеті
          </Link>
          .
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">
          Вже купували у нас?{' '}
          <Link
            className="text-primary underline underline-offset-2"
            href="/login?redirect=/checkout"
          >
            Увійдіть
          </Link>{' '}
          — замовлення збережеться в кабінеті.
        </p>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <Field error={errors.fullName} id="co-fullName" label="Ім’я та прізвище *">
          <Input
            aria-invalid={!!errors.fullName || undefined}
            autoComplete="name"
            className="h-12 bg-card"
            id="co-fullName"
            onChange={(e) => set('fullName', e.target.value)}
            placeholder="Олена Коваленко"
            value={form.fullName}
          />
        </Field>
        <Field error={errors.phone} id="co-phone" label="Телефон *">
          <Input
            aria-invalid={!!errors.phone || undefined}
            autoComplete="tel"
            className="h-12 bg-card tabular-nums"
            id="co-phone"
            inputMode="tel"
            onBlur={() => form.phone && set('phone', formatPhone(form.phone))}
            onChange={(e) => set('phone', e.target.value)}
            placeholder="Наприклад, 067 123 45 67"
            type="tel"
            value={form.phone}
          />
        </Field>
        <Field
          error={errors.email}
          hint={
            emailFix ? (
              <>
                <span className="min-w-0 truncate">
                  Можливо, <b className="font-medium text-heading">{emailFix}</b>?
                </span>
                <button
                  className="inline-flex min-h-8 items-center font-medium text-primary underline underline-offset-2"
                  onClick={() => set('email', emailFix)}
                  type="button"
                >
                  Виправити
                </button>
              </>
            ) : (
              // The same line holds «Можливо, …?» later: nothing below moves when it appears
              'Сюди прийде підтвердження й номер ТТН'
            )
          }
          id="co-email"
          label="Email (необов’язково)"
        >
          <Input
            aria-invalid={!!errors.email || undefined}
            autoComplete="email"
            className="h-12 bg-card"
            id="co-email"
            onChange={(e) => set('email', e.target.value)}
            placeholder="name@gmail.com"
            type="email"
            value={form.email}
          />
        </Field>
      </div>
      <div className="flex flex-col gap-2">
        <CheckRow checked={form.dontCall} onChange={(v) => set('dontCall', v)}>
          Не телефонуйте мені для підтвердження
        </CheckRow>
        <CheckRow checked={form.subscribe} onChange={(v) => set('subscribe', v)}>
          Хочу отримувати знижки й новини на email
        </CheckRow>
      </div>
      <p className="text-xs text-muted-foreground">
        Збережемо введені дані, щоб допомогти, якщо оформлення не вдасться завершити.
      </p>
      <input
        aria-hidden
        autoComplete="off"
        className="absolute -left-[9999px] size-px opacity-0"
        name="company"
        ref={honeypot}
        tabIndex={-1}
      />
    </Step>
  )
}
