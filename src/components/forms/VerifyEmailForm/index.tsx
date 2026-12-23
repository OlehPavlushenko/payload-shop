// The form behind the «Підтвердіть пошту» letter (/verify-email?token=…): the account's password, or a new one («Не
// пам’ятаєте пароль чи не реєструвалися?»), then POST /next/auth/verify confirms the address and signs the buyer in;
// next the cabinet's orders. Same height in both modes, errors in reserved lines. react-hook-form, Auth provider.
'use client'

import { useRouter } from 'next/navigation'
import React, { useState } from 'react'
import { useForm } from 'react-hook-form'

import { FieldLabel } from '@/components/forms/FieldLabel'
import { FormError } from '@/components/forms/FormError'
import { FormItem } from '@/components/forms/FormItem'
import { PasswordInput } from '@/components/forms/PasswordInput'
import { Button } from '@/components/ui/button'
import { pluralUk } from '@/lib/plural'
import { useAuth } from '@/providers/Auth'
import { tryApi } from '@/utilities/api'

type FormData = { password: string }
type Answer = { ok: boolean; message?: string; linked?: number; user?: unknown }

export function VerifyEmailForm({ token, email }: { token: string; email: string }) {
  const router = useRouter()
  const { setUser } = useAuth()
  const [fresh, setFresh] = useState(false)
  const [error, setError] = useState('')
  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
    reset,
  } = useForm<FormData>()

  const onSubmit = async ({ password }: FormData) => {
    setError('')
    const r = (await tryApi('/next/auth/verify', { token, password, fresh })) as Answer
    if (!r.ok) return setError(r.message || 'Не вдалося підтвердити. Спробуйте ще раз.')
    setUser(r.user as Parameters<typeof setUser>[0])
    const n = r.linked ?? 0
    const text = n
      ? `Пошту підтверджено. У кабінеті вже ${n} ${pluralUk(n, ['замовлення', 'замовлення', 'замовлень'])} без реєстрації`
      : 'Пошту підтверджено'
    router.push(`/account?success=${encodeURIComponent(text)}`)
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)}>
      {/* Password managers save the new password for this address */}
      <input
        aria-hidden
        autoComplete="username"
        className="sr-only"
        readOnly
        tabIndex={-1}
        type="email"
        value={email}
      />
      <FormItem>
        <FieldLabel htmlFor="password" required>
          {fresh ? 'Новий пароль' : 'Пароль з реєстрації'}
        </FieldLabel>
        <PasswordInput
          autoComplete={fresh ? 'new-password' : 'current-password'}
          aria-invalid={!!errors.password || undefined}
          aria-required
          id="password"
          placeholder={fresh ? 'Щонайменше 8 символів' : undefined}
          {...register('password', {
            validate: (v) =>
              !v
                ? fresh
                  ? 'Придумайте пароль.'
                  : 'Введіть пароль.'
                : !fresh || v.length >= 8 || 'Щонайменше 8 символів.',
          })}
        />
        <FormError message={errors.password?.message} />
      </FormItem>
      <FormError className="mb-2 min-h-10" message={error} />
      <Button className="relative w-full" disabled={isSubmitting} size="lg" type="submit">
        <span className={isSubmitting ? 'invisible' : undefined}>Підтвердити й увійти</span>
        {isSubmitting && (
          <span className="absolute inset-0 grid place-items-center">Підтверджуємо…</span>
        )}
      </Button>
      <p className="mt-5 text-center text-sm text-muted-foreground">
        <button
          className="min-h-10 font-medium text-primary underline-offset-4 hover:underline"
          onClick={() => {
            setFresh(!fresh)
            setError('')
            reset()
          }}
          type="button"
        >
          {fresh ? 'Я пам’ятаю свій пароль' : 'Не пам’ятаєте пароль? Задайте новий'}
        </button>
      </p>
    </form>
  )
}
