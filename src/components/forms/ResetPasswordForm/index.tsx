// New password from the reset letter (/reset-password?token=…): the password twice (show / hide), POST
// /api/users/reset-password, which also signs the buyer in; then the cabinet. A missing or expired link says so and
// offers a new letter. Errors in reserved lines (no jumps). react-hook-form, Auth provider.
'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import React, { useCallback, useState } from 'react'
import { useForm } from 'react-hook-form'

import { FieldLabel } from '@/components/forms/FieldLabel'
import { FormError } from '@/components/forms/FormError'
import { FormItem } from '@/components/forms/FormItem'
import { PasswordInput } from '@/components/forms/PasswordInput'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/providers/Auth'

type FormData = { password: string; passwordConfirm: string }

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter()
  const { setUser } = useAuth()
  const [error, setError] = useState('')
  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
  } = useForm<FormData>()

  const onSubmit = useCallback(
    async (data: FormData) => {
      setError('')
      const r = await fetch(`${process.env.NEXT_PUBLIC_SERVER_URL}/api/users/reset-password`, {
        body: JSON.stringify({ password: data.password, token }),
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        method: 'POST',
      }).catch(() => null)
      if (!r?.ok) return setError('Посилання застаріло або вже використане. Попросіть новий лист.')
      const json = (await r.json().catch(() => ({}))) as { user?: Parameters<typeof setUser>[0] }
      if (json.user) setUser(json.user)
      router.push(`/account?success=${encodeURIComponent('Пароль змінено')}`)
    },
    [token, router, setUser],
  )

  if (!token) {
    return (
      <div className="flex flex-col items-start gap-4">
        <p className="text-[15px] text-muted-foreground">
          У посиланні немає коду відновлення. Попросіть новий лист — це займе хвилину.
        </p>
        <Button asChild>
          <Link href="/forgot-password">Надіслати новий лист</Link>
        </Button>
      </div>
    )
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)}>
      <div className="flex flex-col gap-1">
        <FormItem>
          <FieldLabel htmlFor="password" required>
            Новий пароль
          </FieldLabel>
          <PasswordInput
            autoComplete="new-password"
            aria-invalid={!!errors.password || undefined}
            aria-required
            id="password"
            placeholder="Щонайменше 8 символів"
            {...register('password', {
              required: 'Придумайте пароль.',
              minLength: { value: 8, message: 'Щонайменше 8 символів.' },
            })}
          />
          <FormError message={errors.password?.message} />
        </FormItem>
        <FormItem>
          <FieldLabel htmlFor="passwordConfirm" required>
            Повторіть пароль
          </FieldLabel>
          <PasswordInput
            autoComplete="new-password"
            aria-invalid={!!errors.passwordConfirm || undefined}
            aria-required
            id="passwordConfirm"
            {...register('passwordConfirm', {
              required: 'Повторіть пароль.',
              validate: (v, values) => v === values.password || 'Паролі не збігаються',
            })}
          />
          <FormError message={errors.passwordConfirm?.message} />
        </FormItem>
      </div>
      <FormError className="mb-2 min-h-10" message={error} />
      <Button className="relative w-full" disabled={isSubmitting} size="lg" type="submit">
        <span className={isSubmitting ? 'invisible' : undefined}>Зберегти пароль</span>
        {isSubmitting && (
          <span className="absolute inset-0 grid place-items-center">Зберігаємо…</span>
        )}
      </Button>
    </form>
  )
}
