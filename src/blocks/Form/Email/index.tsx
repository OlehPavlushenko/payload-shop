// Form-builder «Email» field: a real e-mail input (autocomplete, e-mail keyboard), required and format checks with
// Ukrainian messages, the error in a reserved line under the field (components/forms/FormError).
import type { EmailField } from '@payloadcms/plugin-form-builder/types'
import type { FieldErrorsImpl, FieldValues, UseFormRegister } from 'react-hook-form'

import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import React from 'react'

import { Width } from '../Width'
import { FormItem } from '@/components/forms/FormItem'
import { FormError } from '@/components/forms/FormError'
import { capitaliseFirstLetter } from '@/utilities/capitaliseFirstLetter'

export const Email: React.FC<
  EmailField & {
    errors: Partial<
      FieldErrorsImpl<{
        [x: string]: any
      }>
    >
    register: UseFormRegister<FieldValues>
  }
> = ({ name, defaultValue, errors, label, register, required: requiredFromProps, width }) => {
  return (
    <Width width={width}>
      <FormItem>
        <Label htmlFor={name}>
          {label}
          {requiredFromProps && (
            <span aria-hidden className="text-destructive">
              *
            </span>
          )}
        </Label>
        <Input
          defaultValue={defaultValue}
          aria-invalid={!!errors?.[name] || undefined}
          aria-required={requiredFromProps || undefined}
          autoComplete="email"
          id={name}
          inputMode="email"
          placeholder="name@gmail.com"
          type="email"
          {...register(name, {
            pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'Перевірте адресу пошти.' },
            required: requiredFromProps
              ? `Заповніть поле «${capitaliseFirstLetter(label || name)}».`
              : undefined,
          })}
        />

        <FormError message={typeof errors?.[name]?.message === 'string' ? errors[name]?.message : undefined} />
      </FormItem>
    </Width>
  )
}
