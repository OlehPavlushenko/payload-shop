// Form-builder «Прапорець» field: a checkbox with its label, a Ukrainian required message, the error in a reserved
// line under it (components/forms/FormError).
import type { CheckboxField } from '@payloadcms/plugin-form-builder/types'
import type {
  FieldErrorsImpl,
  FieldValues,
  UseFormGetValues,
  UseFormRegister,
  UseFormSetValue,
} from 'react-hook-form'

import { useFormContext } from 'react-hook-form'

import { Checkbox as CheckboxUi } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import React from 'react'

import { Width } from '../Width'
import { capitaliseFirstLetter } from '@/utilities/capitaliseFirstLetter'
import { FormError } from '@/components/forms/FormError'

export const Checkbox: React.FC<
  CheckboxField & {
    errors: Partial<FieldErrorsImpl<FieldValues>>
    getValues: UseFormGetValues<FieldValues>
    register: UseFormRegister<FieldValues>
    setValue: UseFormSetValue<FieldValues>
  }
> = ({ name, defaultValue, errors, label, register, required: requiredFromProps, width }) => {
  const props = register(name, {
    required: requiredFromProps
      ? `Заповніть поле «${capitaliseFirstLetter(label || name)}».`
      : undefined,
  })
  const { setValue } = useFormContext()

  return (
    <Width width={width}>
      <div className="flex items-center gap-2">
        <CheckboxUi
          defaultChecked={defaultValue}
          aria-invalid={!!errors?.[name] || undefined}
          aria-required={requiredFromProps || undefined}
          id={name}
          {...props}
          onCheckedChange={(checked) => {
            setValue(props.name, checked)
          }}
        />
        <Label htmlFor={name}>
          {label}
          {requiredFromProps && (
            <span aria-hidden className="text-destructive">
              *
            </span>
          )}
        </Label>
      </div>
      <FormError
        message={typeof errors?.[name]?.message === 'string' ? errors[name]?.message : undefined}
      />
    </Width>
  )
}
