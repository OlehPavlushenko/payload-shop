// Form-builder «Текст» field: label with the required star, react-hook-form rules with a Ukrainian message,
// the error in a reserved line under the field (components/forms/FormError). A phone field (its name or label says
// phone / телефон) gets the phone keyboard and the checkout's rule: +380 and 9 digits (lib/checkout/options formatPhone).
import type { TextField } from '@payloadcms/plugin-form-builder/types'
import type { FieldErrorsImpl, FieldValues, UseFormRegister } from 'react-hook-form'

import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import React from 'react'

import { Width } from '../Width'
import { FormItem } from '@/components/forms/FormItem'
import { FormError } from '@/components/forms/FormError'
import { digits, formatPhone } from '@/lib/checkout/options'
import { capitaliseFirstLetter } from '@/utilities/capitaliseFirstLetter'

const PHONE = /phone|телефон/i
const PHONE_RULE = 'Телефон у форматі +380 XX XXX XX XX.'

export const Text: React.FC<
  TextField & {
    errors: Partial<FieldErrorsImpl<FieldValues>>
    register: UseFormRegister<FieldValues>
  }
> = ({ name, defaultValue, errors, label, register, required: requiredFromProps, width }) => {
  const phone = PHONE.test(name) || PHONE.test(label || '')
  const field = register(name, {
    required: requiredFromProps
      ? `Заповніть поле «${capitaliseFirstLetter(label || name)}».`
      : undefined,
    validate: phone
      ? (v: unknown) =>
          !String(v ?? '').trim() || digits(formatPhone(String(v))).length === 12 || PHONE_RULE
      : undefined,
  })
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
          id={name}
          type={phone ? 'tel' : 'text'}
          {...(phone && { autoComplete: 'tel', inputMode: 'tel' as const, placeholder: '+380' })}
          {...field}
          onBlur={(e) => {
            if (phone && e.target.value.trim()) e.target.value = formatPhone(e.target.value)
            return field.onBlur(e)
          }}
        />

        <FormError
          message={typeof errors?.[name]?.message === 'string' ? errors[name]?.message : undefined}
        />
      </FormItem>
    </Width>
  )
}
