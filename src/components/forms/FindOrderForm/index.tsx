// Guest order lookup form: e-mail and order number; asks the server to e-mail the order's access link
// (./sendOrderAccessEmail). After sending, the form swaps in place for «Перевірте пошту». Errors in reserved lines;
// the button keeps its width while it works. react-hook-form, Auth provider (prefill).
'use client'

import { MailCheck } from 'lucide-react'
import React, { useCallback, useState } from 'react'
import { useForm } from 'react-hook-form'

import { FieldLabel } from '@/components/forms/FieldLabel'
import { FormError } from '@/components/forms/FormError'
import { FormItem } from '@/components/forms/FormItem'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/providers/Auth'

import { sendOrderAccessEmail } from './sendOrderAccessEmail'

type FormData = { email: string; orderID: string }

export const FindOrderForm: React.FC<{ initialEmail?: string }> = ({ initialEmail }) => {
  const { user } = useAuth()
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
  } = useForm<FormData>({ defaultValues: { email: initialEmail || user?.email } })

  const onSubmit = useCallback(async (data: FormData) => {
    setSubmitError(null)
    try {
      const result = await sendOrderAccessEmail({
        email: data.email,
        orderID: data.orderID.replace(/\D/g, '') || data.orderID,
      })
      if (result.success) setSuccess(true)
      else setSubmitError(result.error || 'Щось пішло не так. Спробуйте ще раз.')
    } catch {
      setSubmitError('Щось пішло не так. Спробуйте ще раз.')
    }
  }, [])

  if (success) {
    return (
      <div className="flex flex-col items-start gap-4">
        <span className="grid size-14 place-items-center rounded-full bg-secondary text-primary">
          <MailCheck aria-hidden className="size-7" strokeWidth={1.6} />
        </span>
        <h2 className="text-lg font-semibold text-heading">Перевірте пошту</h2>
        <p className="text-[15px] text-muted-foreground">
          Якщо замовлення з такою поштою й номером існує, ми надіслали лист із посиланням на нього.
        </p>
      </div>
    )
  }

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
          <FieldLabel htmlFor="orderID" required>
            Номер замовлення
          </FieldLabel>
          <Input
            aria-invalid={!!errors.orderID || undefined}
            aria-required
            id="orderID"
            autoComplete="off"
            inputMode="numeric"
            placeholder="Напр. 1014"
            {...register('orderID', { required: 'Вкажіть номер замовлення.' })}
          />
          <FormError message={errors.orderID?.message} />
        </FormItem>
      </div>
      <FormError className="mb-2 min-h-10" message={submitError} />
      <Button className="relative w-full" disabled={isSubmitting} size="lg" type="submit">
        <span className={isSubmitting ? 'invisible' : undefined}>Надіслати посилання</span>
        {isSubmitting && (
          <span className="absolute inset-0 grid place-items-center">Надсилаємо…</span>
        )}
      </Button>
    </form>
  )
}
