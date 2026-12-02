// Login form: email + password, logs in via the Auth provider and follows the safe redirect.
'use client'

import { FormError } from '@/components/forms/FormError'
import { FormItem } from '@/components/forms/FormItem'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/providers/Auth'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { getSafeRedirect } from 'payload/shared'
import React, { useCallback, useRef } from 'react'
import { useForm } from 'react-hook-form'

type FormData = {
  email: string
  password: string
}

export const LoginForm: React.FC = () => {
  const searchParams = useSearchParams()
  const allParams = searchParams.toString() ? `?${searchParams.toString()}` : ''
  const redirect = useRef(
    getSafeRedirect({
      fallbackTo: '/account',
      redirectTo: searchParams.get('redirect') ?? '',
    }),
  )
  const { login } = useAuth()
  const router = useRouter()
  const [error, setError] = React.useState<null | string>(null)

  const {
    formState: { errors, isLoading },
    handleSubmit,
    register,
  } = useForm<FormData>()

  const onSubmit = useCallback(
    async (data: FormData) => {
      try {
        await login(data)
        router.push(redirect.current)
      } catch (_) {
        setError('Невірна пошта або пароль. Спробуйте ще раз.')
      }
    },
    [login, router],
  )

  return (
    <form className="" onSubmit={handleSubmit(onSubmit)}>
      <div className="flex flex-col gap-3">
        <FormItem>
          <Label htmlFor="email">Електронна пошта</Label>
          <Input
            id="email"
            type="email"
            {...register('email', { required: 'Вкажіть електронну пошту.' })}
          />
          <FormError message={errors.email?.message} />
        </FormItem>

        <FormItem>
          <Label htmlFor="password">Пароль</Label>
          <Input
            id="password"
            type="password"
            {...register('password', { required: 'Введіть пароль.' })}
          />
          <FormError message={errors.password?.message} />
        </FormItem>

        <div className="text-primary/70 mb-6 prose prose-a:hover:text-primary dark:prose-invert">
          <p>
            Забули пароль?{' '}
            <Link href={`/forgot-password${allParams}`}>Відновити</Link>
          </p>
        </div>
      </div>

      {/* The form's message sits in a reserved line above the buttons (the form doesn't move) */}
      <FormError className="mb-3" message={error} />
      <div className="flex gap-4 justify-between">
        <Button asChild variant="outline" size="lg">
          <Link href={`/create-account${allParams}`} className="grow max-w-[50%]">
            Створити акаунт
          </Link>
        </Button>
        <Button className="grow" disabled={isLoading} size="lg" type="submit" variant="default">
          {isLoading ? 'Зачекайте…' : 'Увійти'}
        </Button>
      </div>
    </form>
  )
}
