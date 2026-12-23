// Login form: e-mail and password (show / hide, «Забули пароль?» beside its label), logs in via the Auth provider
// and follows the safe redirect (?redirect=, default /account — the cabinet overview). Errors sit in reserved lines (the form never
// moves); an account that hasn't confirmed its e-mail gets «Надіслати лист ще раз» (POST /next/auth/resend) in
// the «Немає акаунта?» line. The button keeps its width while it works. react-hook-form.
'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { getSafeRedirect } from 'payload/shared'
import React, { useCallback, useState } from 'react'
import { useForm } from 'react-hook-form'

import { FieldLabel } from '@/components/forms/FieldLabel'
import { FormError } from '@/components/forms/FormError'
import { FormItem } from '@/components/forms/FormItem'
import { PasswordInput } from '@/components/forms/PasswordInput'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/providers/Auth'

type FormData = { email: string; password: string }

export const LoginForm: React.FC = () => {
  const searchParams = useSearchParams()
  const allParams = searchParams.toString() ? `?${searchParams.toString()}` : ''
  // Where to go after logging in: fixed when the form opens
  const [redirect] = useState(() =>
    getSafeRedirect({ fallbackTo: '/account', redirectTo: searchParams.get('redirect') ?? '' }),
  )
  const { login } = useAuth()
  const router = useRouter()
  const [error, setError] = useState<null | string>(null)
  // An account that hasn't confirmed its e-mail: offer the letter again (POST /next/auth/resend)
  const [unverified, setUnverified] = useState<string | null>(null)
  const [resent, setResent] = useState(false)

  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
  } = useForm<FormData>()

  const onSubmit = useCallback(
    async (data: FormData) => {
      setError(null)
      try {
        await login(data)
        router.push(redirect)
      } catch (e) {
        const unverified = e instanceof Error && e.message === 'unverified'
        setUnverified(unverified ? data.email : null)
        setResent(false)
        setError(
          unverified
            ? 'Спершу підтвердіть пошту: ми надіслали лист із посиланням, коли ви реєструвалися.'
            : e instanceof Error && e.message === 'wait'
              ? 'Забагато спроб. Спробуйте за 10 хвилин.'
              : 'Невірна пошта або пароль.',
        )
      }
    },
    [login, redirect, router],
  )

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)}>
      <div className="flex flex-col gap-1">
        <FormItem>
          <FieldLabel htmlFor="email" required>
            Електронна пошта
          </FieldLabel>
          <Input
            autoComplete="email"
            aria-invalid={!!errors.email || undefined}
            aria-required
            id="email"
            placeholder="you@example.com"
            type="email"
            {...register('email', {
              required: 'Вкажіть електронну пошту.',
              pattern: {
                value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                message: 'Перевірте адресу пошти, напр. name@gmail.com.',
              },
            })}
          />
          <FormError message={errors.email?.message} />
        </FormItem>
        <FormItem>
          <div className="flex items-baseline justify-between gap-3">
            <FieldLabel htmlFor="password" required>
              Пароль
            </FieldLabel>
            <Link
              className="text-sm text-primary underline-offset-4 hover:underline"
              href={`/forgot-password${allParams}`}
            >
              Забули пароль?
            </Link>
          </div>
          <PasswordInput
            autoComplete="current-password"
            aria-invalid={!!errors.password || undefined}
            aria-required
            id="password"
            {...register('password', { required: 'Введіть пароль.' })}
          />
          <FormError message={errors.password?.message} />
        </FormItem>
      </div>

      {/* The form's message sits in a reserved line above the button (the form doesn't move); one line — «Невірна
          пошта або пароль» fits it, two left a hole above «Увійти» */}
      <FormError className="mb-2" message={error} />
      <Button className="relative w-full" disabled={isSubmitting} size="lg" type="submit">
        <span className={isSubmitting ? 'invisible' : undefined}>Увійти</span>
        {isSubmitting && <span className="absolute inset-0 grid place-items-center">Входимо…</span>}
      </Button>
      {/* Same line, same height: «no account» or, for an unconfirmed account, the letter again */}
      <p className="mt-5 text-center text-sm text-muted-foreground">
        {unverified ? (
          resent ? (
            <>Лист надіслано ще раз на {unverified}. Перевірте «Спам», якщо не бачите.</>
          ) : (
            <>
              Немає листа?{' '}
              <button
                className="font-medium text-primary underline-offset-4 hover:underline"
                onClick={async () => {
                  await fetch('/next/auth/resend', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email: unverified }),
                  }).catch(() => {})
                  setResent(true)
                }}
                type="button"
              >
                Надіслати лист ще раз
              </button>
            </>
          )
        ) : (
          <>
            Немає акаунта?{' '}
            <Link
              className="font-medium text-primary underline-offset-4 hover:underline"
              href={`/create-account${allParams}`}
            >
              Зареєструватися
            </Link>
          </>
        )}
      </p>
    </form>
  )
}
