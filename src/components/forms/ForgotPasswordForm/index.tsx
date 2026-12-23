// Forgot-password form: the account's e-mail; asks the Payload users API to send a reset link (the letter leads to
// /reset-password, collections/Users). After sending, the form swaps in place for «Перевірте пошту» with the address
// and a way back to login. Errors in a reserved line. react-hook-form.
'use client'

import { MailCheck } from 'lucide-react'
import Link from 'next/link'
import React, { useCallback, useState } from 'react'
import { useForm } from 'react-hook-form'

import { FieldLabel } from '@/components/forms/FieldLabel'
import { FormError } from '@/components/forms/FormError'
import { FormItem } from '@/components/forms/FormItem'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

export const ForgotPasswordForm: React.FC = () => {
  const [error, setError] = useState('')
  const [sentTo, setSentTo] = useState('')
  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
  } = useForm<{ email: string }>()

  const onSubmit = useCallback(async (data: { email: string }) => {
    setError('')
    const r = await fetch(`${process.env.NEXT_PUBLIC_SERVER_URL}/api/users/forgot-password`, {
      body: JSON.stringify(data),
      headers: { 'Content-Type': 'application/json' },
      method: 'POST',
    }).catch(() => null)
    if (r?.ok) setSentTo(data.email)
    else if (r?.status === 429) setError('Забагато листів із вашої мережі. Спробуйте за годину.')
    else setError('Не вдалося надіслати лист. Спробуйте ще раз за хвилину.')
  }, [])

  if (sentTo) {
    return (
      <div className="flex flex-col items-start gap-4">
        <span className="grid size-14 place-items-center rounded-full bg-secondary text-primary">
          <MailCheck aria-hidden className="size-7" strokeWidth={1.6} />
        </span>
        <h2 className="text-lg font-semibold text-heading">Перевірте пошту</h2>
        <p className="text-[15px] text-muted-foreground">
          Якщо акаунт з адресою <b className="text-heading">{sentTo}</b> існує, ми надіслали лист із
          посиланням для нового пароля. Посилання діє годину.
        </p>
        <Button asChild variant="outline">
          <Link href="/login">Повернутися до входу</Link>
        </Button>
      </div>
    )
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)}>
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
      <FormError className="mb-2 min-h-10" message={error} />
      <Button className="relative w-full" disabled={isSubmitting} size="lg" type="submit">
        <span className={isSubmitting ? 'invisible' : undefined}>Надіслати посилання</span>
        {isSubmitting && (
          <span className="absolute inset-0 grid place-items-center">Надсилаємо…</span>
        )}
      </Button>
      <p className="mt-5 text-center text-sm text-muted-foreground">
        Згадали пароль?{' '}
        <Link className="font-medium text-primary underline-offset-4 hover:underline" href="/login">
          Увійти
        </Link>
      </p>
    </form>
  )
}
