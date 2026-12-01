// Sign-up form: creates a customer via the Payload users API, then logs in (react-hook-form, Auth provider).
'use client'

import { FormError } from '@/components/forms/FormError'
import { FormItem } from '@/components/forms/FormItem'
import { Message } from '@/components/Message'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/providers/Auth'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { getSafeRedirect } from 'payload/shared'
import React, { useCallback, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'

type FormData = {
  email: string
  password: string
  passwordConfirm: string
}

export const CreateAccountForm: React.FC = () => {
  const searchParams = useSearchParams()
  const allParams = searchParams.toString() ? `?${searchParams.toString()}` : ''
  const { login } = useAuth()
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<null | string>(null)

  const {
    formState: { errors },
    handleSubmit,
    register,
    watch,
  } = useForm<FormData>()

  const password = useRef({})
  password.current = watch('password', '')

  const onSubmit = useCallback(
    async (data: FormData) => {
      const response = await fetch(`${process.env.NEXT_PUBLIC_SERVER_URL}/api/users`, {
        body: JSON.stringify(data),
        headers: {
          'Content-Type': 'application/json',
        },
        method: 'POST',
      })

      if (!response.ok) {
        const message = 'Не вдалося створити акаунт. Можливо, ця пошта вже зареєстрована.'
        setError(message)
        return
      }

      const redirect = getSafeRedirect({
        fallbackTo: `/account?success=${encodeURIComponent('Акаунт створено')}`,
        redirectTo: searchParams.get('redirect') ?? '',
      })

      const timer = setTimeout(() => {
        setLoading(true)
      }, 1000)

      try {
        await login(data)
        clearTimeout(timer)
        router.push(redirect)
      } catch (_) {
        clearTimeout(timer)
        setError('Невірна пошта або пароль. Спробуйте ще раз.')
      }
    },
    [login, router, searchParams],
  )

  return (
    <form className="max-w-lg py-4" onSubmit={handleSubmit(onSubmit)}>
      <div className="prose dark:prose-invert mb-6">
        <p>
          {`Створіть акаунт, щоб стежити за замовленнями та зберігати адреси доставки. Щоб керувати всіма користувачами, `}
          <Link href="/admin/collections/users">увійдіть в адмін-панель</Link>.
        </p>
      </div>

      <Message error={error} />

      <div className="flex flex-col gap-8 mb-8">
        <FormItem>
          <Label htmlFor="email" className="mb-2">
            Електронна пошта
          </Label>
          <Input
            id="email"
            {...register('email', { required: 'Вкажіть електронну пошту.' })}
            type="email"
          />
          {errors.email && <FormError message={errors.email.message} />}
        </FormItem>

        <FormItem>
          <Label htmlFor="password" className="mb-2">
            Пароль
          </Label>
          <Input
            id="password"
            {...register('password', { required: 'Введіть пароль.' })}
            type="password"
          />
          {errors.password && <FormError message={errors.password.message} />}
        </FormItem>

        <FormItem>
          <Label htmlFor="passwordConfirm" className="mb-2">
            Підтвердіть пароль
          </Label>
          <Input
            id="passwordConfirm"
            {...register('passwordConfirm', {
              required: 'Підтвердіть пароль.',
              validate: (value) => value === password.current || 'Паролі не збігаються',
            })}
            type="password"
          />
          {errors.passwordConfirm && <FormError message={errors.passwordConfirm.message} />}
        </FormItem>
      </div>
      <Button disabled={loading} type="submit" variant="default">
        {loading ? 'Зачекайте…' : 'Створити акаунт'}
      </Button>

      <div className="prose dark:prose-invert mt-8">
        <p>
          {'Вже маєте акаунт? '}
          <Link href={`/login${allParams}`}>Увійти</Link>
        </p>
      </div>
    </form>
  )
}
