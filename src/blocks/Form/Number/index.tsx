// Form-builder «Число» field: label with the required star, a Ukrainian required message, the error in a reserved
// line under the field (components/forms/FormError).
import type { TextField } from '@payloadcms/plugin-form-builder/types'
import type { FieldErrorsImpl, FieldValues, UseFormRegister } from 'react-hook-form'

import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import React from 'react'

import { Error } from '../Error'
import { Width } from '../Width'
import { FormError } from '@/components/forms/FormError'
import { FormItem } from '@/components/forms/FormItem'
import { capitaliseFirstLetter } from '@/utilities/capitaliseFirstLetter'
export const Number: React.FC<
  TextField & {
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
          id={name}
          type="number"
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
