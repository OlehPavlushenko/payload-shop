// Form-builder «Вибір» field: a label (with the required star) and the ui/select dropdown with the field's options
// (react-hook-form Controller); the error in a reserved line under it (components/forms/FormError), like the text fields.
import type { SelectField } from '@payloadcms/plugin-form-builder/types'
import type { Control, FieldErrorsImpl, FieldValues } from 'react-hook-form'

import { Label } from '@/components/ui/label'
import {
  Select as SelectComponent,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import React from 'react'
import { Controller } from 'react-hook-form'

import { FormError } from '@/components/forms/FormError'
import { FormItem } from '@/components/forms/FormItem'
import { Width } from '../Width'

export const Select: React.FC<
  SelectField & {
    control: Control<FieldValues>
    errors: Partial<FieldErrorsImpl<FieldValues>>
  }
> = ({ name, control, errors, label, options, required, width }) => {
  return (
    <Width width={width}>
      <FormItem>
        <Label htmlFor={name}>
          {label}
          {required && (
            <span aria-hidden className="text-destructive">
              *
            </span>
          )}
        </Label>
        <Controller
          control={control}
          defaultValue=""
          name={name}
          render={({ field: { onChange, value } }) => {
            const controlledValue = options.find((t) => t.value === value)

            return (
              <SelectComponent
                onValueChange={(val) => onChange(val)}
                value={controlledValue?.value}
              >
                <SelectTrigger
                  aria-invalid={!!errors?.[name] || undefined}
                  className="mb-0 w-full"
                  id={name}
                >
                  <SelectValue placeholder={label} />
                </SelectTrigger>
                <SelectContent>
                  {options.map(({ label, value }) => {
                    return (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    )
                  })}
                </SelectContent>
              </SelectComponent>
            )
          }}
          rules={{ required: required ? `Оберіть «${label || name}».` : undefined }}
        />
        <FormError
          message={typeof errors?.[name]?.message === 'string' ? errors[name]?.message : undefined}
        />
      </FormItem>
    </Width>
  )
}
