// The buyer's profile in the cabinet (/account), two cards: ProfileForm — name, e-mail and phone-less contacts,
// saved with «Зберегти зміни» (enabled once something changed); PasswordForm — a new password twice with show /
// hide, its own «Змінити пароль». Both PATCH /api/users/<id> (cookies) and update the Auth provider; results as
// toasts; errors in reserved lines (no jumps). react-hook-form, sonner.
'use client'

import { useRouter } from 'next/navigation'
import React, { useCallback, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from '@/lib/toast'

import { FieldLabel } from '@/components/forms/FieldLabel'
import { FormError } from '@/components/forms/FormError'
import { FormItem } from '@/components/forms/FormItem'
import { PasswordInput } from '@/components/forms/PasswordInput'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { User } from '@/payload-types'
import { useAuth } from '@/providers/Auth'

async function patchUser(id: User['id'], data: object) {
  const r = await fetch(`${process.env.NEXT_PUBLIC_SERVER_URL}/api/users/${id}`, {
    body: JSON.stringify(data),
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    method: 'PATCH',
  })
  return r.ok ? ((await r.json()) as { doc: User }).doc : null
}

const card = 'rounded-(--radius) border border-border bg-card p-5 md:p-8'

export function ProfileForm() {
  const { setUser, user } = useAuth()
  const router = useRouter()
  const {
    formState: { errors, isSubmitting, isDirty },
    handleSubmit,
    register,
    reset,
  } = useForm<{ name: string; email: string }>()

  useEffect(() => {
    if (user === null) router.push(`/login?redirect=${encodeURIComponent('/account/profile')}`)
    if (user) reset({ name: user.name ?? '', email: user.email })
  }, [user, router, reset])

  const onSubmit = useCallback(
    async (data: { name: string; email: string }) => {
      if (!user) return
      const doc = await patchUser(user.id, data)
      if (!doc) return toast.error('Не вдалося зберегти. Можливо, ця пошта вже зайнята.')
      setUser(doc)
      reset({ name: doc.name ?? '', email: doc.email })
      // A new e-mail is confirmed again (collections/Users): the letter goes to the new address
      if (doc.email.toLowerCase() !== user.email.toLowerCase())
        toast.success(
          `Збережено. Підтвердіть нову пошту — ми надіслали лист на ${doc.email}; увійти з нею можна після підтвердження.`,
        )
      else toast.success('Дані збережено')
    },
    [user, setUser, reset],
  )

  return (
    <form className={card} onSubmit={handleSubmit(onSubmit)}>
      <h2 className="text-lg font-semibold text-heading">Особисті дані</h2>
      <p className="mt-1 mb-6 text-sm text-muted-foreground">
        Підставляються в оформлення замовлення, щоб не вводити щоразу.
      </p>
      <div className="grid gap-x-5 gap-y-1 md:grid-cols-2">
        <FormItem>
          <FieldLabel htmlFor="name" required>
            Ім’я та прізвище
          </FieldLabel>
          <Input
            autoComplete="name"
            aria-invalid={!!errors.name || undefined}
            aria-required
            id="name"
            {...register('name', { required: 'Вкажіть ім’я.' })}
          />
          <FormError message={errors.name?.message} />
        </FormItem>
        <FormItem>
          <FieldLabel htmlFor="email" required>
            Електронна пошта
          </FieldLabel>
          <Input
            autoComplete="email"
            aria-invalid={!!errors.email || undefined}
            aria-required
            id="email"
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
      </div>
      <Button className="mt-3 min-w-44" disabled={isSubmitting || !isDirty} type="submit">
        {isSubmitting ? 'Зберігаємо…' : 'Зберегти зміни'}
      </Button>
    </form>
  )
}

export function PasswordForm() {
  const { user } = useAuth()
  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
    reset,
  } = useForm<{ password: string; passwordConfirm: string }>({
    defaultValues: { password: '', passwordConfirm: '' },
  })

  const onSubmit = useCallback(
    async (data: { password: string; passwordConfirm: string }) => {
      if (!user) return
      const doc = await patchUser(user.id, data)
      if (!doc) return toast.error('Не вдалося змінити пароль.')
      reset({ password: '', passwordConfirm: '' })
      toast.success('Пароль змінено')
    },
    [user, reset],
  )

  return (
    <form className={card} onSubmit={handleSubmit(onSubmit)}>
      <h2 className="text-lg font-semibold text-heading">Пароль</h2>
      <p className="mt-1 mb-6 text-sm text-muted-foreground">
        Щонайменше 8 символів. Після зміни ви залишитеся в кабінеті.
      </p>
      <div className="grid gap-x-5 gap-y-1 md:grid-cols-2">
        <FormItem>
          <FieldLabel htmlFor="password" required>
            Новий пароль
          </FieldLabel>
          <PasswordInput
            autoComplete="new-password"
            aria-invalid={!!errors.password || undefined}
            aria-required
            id="password"
            {...register('password', {
              required: 'Введіть новий пароль.',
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
      <Button className="mt-3 min-w-44" disabled={isSubmitting} type="submit" variant="outline">
        {isSubmitting ? 'Змінюємо…' : 'Змінити пароль'}
      </Button>
    </form>
  )
}
