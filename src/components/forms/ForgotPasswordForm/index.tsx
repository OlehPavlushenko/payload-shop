// Forgot-password form: asks the Payload users API to email a password reset link.
'use client'

import { FormError } from '@/components/forms/FormError'
import { FormItem } from '@/components/forms/FormItem'
import { Message } from '@/components/Message'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import Link from 'next/link'
import React, { Fragment, useCallback, useState } from 'react'
import { useForm } from 'react-hook-form'

type FormData = {
  email: string
}

export const ForgotPasswordForm: React.FC = () => {
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  const {
    formState: { errors },
    handleSubmit,
    register,
  } = useForm<FormData>()

  const onSubmit = useCallback(async (data: FormData) => {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_SERVER_URL}/api/users/forgot-password`,
      {
        body: JSON.stringify(data),
        headers: {
          'Content-Type': 'application/json',
        },
        method: 'POST',
      },
    )

    if (response.ok) {
      setSuccess(true)
      setError('')
    } else {
      setError(
        'Не вдалося надіслати лист для відновлення пароля. Спробуйте ще раз.',
      )
    }
  }, [])

  return (
    <Fragment>
      {!success && (
        <React.Fragment>
          <h1 className="text-xl mb-4">Відновлення пароля</h1>
          <div className="prose dark:prose-invert mb-8">
            <p>
              {`Вкажіть електронну пошту — ми надішлемо лист з інструкцією, як змінити пароль. Щоб
              керувати всіма користувачами, `}
              <Link href="/admin/collections/users">увійдіть в адмін-панель</Link>.
            </p>
          </div>
          <form className="max-w-lg" onSubmit={handleSubmit(onSubmit)}>
            <Message className="mb-8" error={error} />

            <FormItem className="mb-8">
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

            <Button type="submit" variant="default">
              Надіслати лист
            </Button>
          </form>
        </React.Fragment>
      )}
      {success && (
        <React.Fragment>
          <h1 className="text-xl mb-4">Лист надіслано</h1>
          <div className="prose dark:prose-invert">
            <p>Перевірте пошту: у листі є посилання, за яким можна безпечно змінити пароль.</p>
          </div>
        </React.Fragment>
      )}
    </Fragment>
  )
}
