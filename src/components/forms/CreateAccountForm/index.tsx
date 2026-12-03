// Sign-up form: name, e-mail and a password (show / hide, at least 8 characters), creates a customer via the
// Payload users API; the account confirms its e-mail first (Users auth.verify), so the form turns into «Перевірте
// пошту» with the address. Errors in reserved lines (no jumps); the button keeps its width while it works.
// react-hook-form.
'use client'

import { MailCheck } from 'lucide-react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import React, { useCallback, useState } from 'react'
import { useForm } from 'react-hook-form'

import { FieldLabel } from '@/components/forms/FieldLabel'
import { FormError } from '@/components/forms/FormError'
import { FormItem } from '@/components/forms/FormItem'
import { PasswordInput } from '@/components/forms/PasswordInput'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

type FormData = { name: string; email: string; password: string }

export const CreateAccountForm: React.FC = () => {
  const searchParams = useSearchParams()
  const allParams = searchParams.toString() ? `?${searchParams.toString()}` : ''
  const [error, setError] = useState<null | string>(null)
  const [sentTo, setSentTo] = useState<string | null>(null)

  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
  } = useForm<FormData>()

  const onSubmit = useCallback(
    async (data: FormData) => {
      setError(null)
      const response = await fetch(`${process.env.NEXT_PUBLIC_SERVER_URL}/api/users`, {
        body: JSON.stringify({ ...data, passwordConfirm: data.password }),
        headers: { 'Content-Type': 'application/json' },
        method: 'POST',
      })
      if (!response.ok) {
        setError('Не вдалося створити акаунт. Можливо, ця пошта вже зареєстрована — спробуйте увійти.')
        return
      }
      setSentTo(data.email)
    },
    [],
  )

  if (sentTo) {
    return (
      <div className="grid gap-4" role="status">
        <MailCheck aria-hidden className="size-10 text-primary" strokeWidth={1.5} />
        <h2 className="text-xl font-semibold text-heading">Перевірте пошту</h2>
        <p className="text-sm text-muted-foreground">
          Ми надіслали лист на <b className="text-heading">{sentTo}</b>. Натисніть у ньому «Підтвердити пошту» — і можна входити. Замовлення на цю
          адресу зʼявляться в кабінеті.
        </p>
        <p className="text-sm text-muted-foreground">Листа немає кілька хвилин? Перевірте «Спам».</p>
        <Link className="text-sm font-medium text-primary underline-offset-4 hover:underline" href={`/login${allParams}`}>
          До входу
        </Link>
      </div>
    )
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)}>
      <div className="flex flex-col gap-1">
        <FormItem>
          <FieldLabel htmlFor="name" required>Імʼя</FieldLabel>
          <Input autoComplete="name" aria-invalid={!!errors.name || undefined} aria-required id="name" placeholder="Як до вас звертатися" {...register('name', { required: 'Вкажіть імʼя.' })} />
          <FormError message={errors.name?.message} />
        </FormItem>
        <FormItem>
          <FieldLabel htmlFor="email" required>Електронна пошта</FieldLabel>
          <Input autoComplete="email" aria-invalid={!!errors.email || undefined} aria-required id="email" placeholder="you@example.com" type="email" {...register('email', { required: 'Вкажіть електронну пошту.', pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'Перевірте адресу пошти, напр. name@gmail.com.' } })} />
          <FormError message={errors.email?.message} />
        </FormItem>
        <FormItem>
          <FieldLabel htmlFor="password" required>Пароль</FieldLabel>
          <PasswordInput
            autoComplete="new-password"
            aria-invalid={!!errors.password || undefined} aria-required id="password"
            placeholder="Щонайменше 8 символів"
            {...register('password', { required: 'Придумайте пароль.', minLength: { value: 8, message: 'Щонайменше 8 символів.' } })}
          />
          <FormError message={errors.password?.message} />
        </FormItem>
      </div>

      {/* The form's message sits in a reserved line above the button (the form doesn't move) */}
      <FormError className="mb-2 min-h-10" message={error} />
      <Button className="relative w-full" disabled={isSubmitting} size="lg" type="submit">
        <span className={isSubmitting ? 'invisible' : undefined}>Створити акаунт</span>
        {isSubmitting && <span className="absolute inset-0 grid place-items-center">Створюємо…</span>}
      </Button>
      <p className="mt-5 text-center text-sm text-muted-foreground">
        Вже маєте акаунт?{' '}
        <Link className="font-medium text-primary underline-offset-4 hover:underline" href={`/login${allParams}`}>
          Увійти
        </Link>
      </p>
    </form>
  )
}
