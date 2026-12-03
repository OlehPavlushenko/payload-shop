// Form-builder «Текстова область» field: label with the required star, a Ukrainian required message, the error in a
// reserved line under the field (components/forms/FormError).
import type { TextField } from '@payloadcms/plugin-form-builder/types'
import type { FieldErrorsImpl, FieldValues, UseFormRegister } from 'react-hook-form'

import { Label } from '@/components/ui/label'
import { Textarea as TextAreaComponent } from '@/components/ui/textarea'
import React from 'react'

import { Width } from '../Width'
import { capitaliseFirstLetter } from '@/utilities/capitaliseFirstLetter'
import { FormItem } from '@/components/forms/FormItem'
import { FormError } from '@/components/forms/FormError'

export const Textarea: React.FC<
  TextField & {
    errors: Partial<
      FieldErrorsImpl<{
        [x: string]: any
      }>
    >
    register: UseFormRegister<FieldValues>
    rows?: number
  }
> = ({
  name,
  defaultValue,
  errors,
  label,
  register,
  required: requiredFromProps,
  rows = 3,
  width,
}) => {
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

        <TextAreaComponent
          defaultValue={defaultValue}
          aria-invalid={!!errors?.[name] || undefined}
          aria-required={requiredFromProps || undefined}
          id={name}
          rows={rows}
          {...register(name, {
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
