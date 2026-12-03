// Address form: create/update a customer address via the ecommerce plugin — name, phone, company, address, city,
// region, postcode, country in a two-column grid (one on phones); required fields marked with a star
// (components/forms/FieldLabel) and aria-required, phone and postcode with the right keyboards; errors in reserved
// lines. react-hook-form, shadcn Select.
'use client'
import React, { useCallback } from 'react'
import { useForm } from 'react-hook-form'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAddresses } from '@payloadcms/plugin-ecommerce/client/react'
import { DEFAULT_COUNTRY, supportedCountries } from '@/lib/countries'
import { Address, Config } from '@/payload-types'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

import { Button } from '@/components/ui/button'
import { deepMergeSimple } from 'payload/shared'
import { FieldLabel } from '@/components/forms/FieldLabel'
import { FormError } from '@/components/forms/FormError'
import { FormItem } from '@/components/forms/FormItem'

// Country names in Ukrainian from the ISO code (falls back to the plugin's English label).
const countryNames = new Intl.DisplayNames(['uk'], { type: 'region' })

type AddressFormValues = {
  title?: string | null
  firstName?: string | null
  lastName?: string | null
  company?: string | null
  addressLine1?: string | null
  addressLine2?: string | null
  city?: string | null
  state?: string | null
  postalCode?: string | null
  country?: string | null
  phone?: string | null
}

type Props = {
  addressID?: Config['db']['defaultIDType']
  initialData?: Omit<Address, 'country' | 'id' | 'updatedAt' | 'createdAt'> & { country?: string }
  callback?: (data: Partial<Address>) => void
  /**
   * If true, the form will not submit to the API.
   */
  skipSubmission?: boolean
}

export const AddressForm: React.FC<Props> = ({
  addressID,
  initialData,
  callback,
  skipSubmission,
}) => {
  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
  } = useForm<AddressFormValues>({
    defaultValues: { country: DEFAULT_COUNTRY, ...initialData },
  })

  const { createAddress, updateAddress } = useAddresses()

  const onSubmit = useCallback(
    async (data: AddressFormValues) => {
      const newData = deepMergeSimple(initialData || {}, data)

      if (!skipSubmission) {
        if (addressID) {
          await updateAddress(addressID, newData)
        } else {
          await createAddress(newData)
        }
      }

      if (callback) {
        callback(newData)
      }
    },
    [initialData, skipSubmission, callback, addressID, updateAddress, createAddress],
  )

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <div className="mb-6 grid gap-x-4 gap-y-1 sm:grid-cols-2">
        <div className="contents">
          <FormItem>
            <FieldLabel htmlFor="firstName" required>{"Ім'я"}</FieldLabel>
            <Input
              id="firstName"
              autoComplete="given-name"
              aria-invalid={!!errors.firstName || undefined}
              aria-required
              {...register('firstName', { required: "Вкажіть ім'я." })}
            />
            <FormError message={errors.firstName?.message} />
          </FormItem>

          <FormItem>
            <FieldLabel htmlFor="lastName" required>Прізвище</FieldLabel>
            <Input
              autoComplete="family-name"
              id="lastName"
              aria-invalid={!!errors.lastName || undefined}
              aria-required
              {...register('lastName', { required: 'Вкажіть прізвище.' })}
            />
            <FormError message={errors.lastName?.message} />
          </FormItem>
        </div>

        <FormItem>
          <Label htmlFor="phone">Телефон</Label>
          <Input autoComplete="tel" id="phone" inputMode="tel" placeholder="+380 __ ___ __ __" type="tel" {...register('phone')} />
          <FormError message={errors.phone?.message} />
        </FormItem>

        <FormItem>
          <Label htmlFor="company">Компанія</Label>
          <Input id="company" autoComplete="organization" {...register('company')} />
          <FormError message={errors.company?.message} />
        </FormItem>

        <FormItem className="sm:col-span-2">
          <FieldLabel htmlFor="addressLine1" required>Адреса</FieldLabel>
          <Input
            id="addressLine1"
            autoComplete="address-line1"
            aria-invalid={!!errors.addressLine1 || undefined}
            aria-required
            {...register('addressLine1', { required: 'Вкажіть адресу.' })}
          />
          <FormError message={errors.addressLine1?.message} />
        </FormItem>

        <FormItem>
          <Label htmlFor="addressLine2">{"Квартира, під'їзд тощо"}</Label>
          <Input id="addressLine2" autoComplete="address-line2" {...register('addressLine2')} />
          <FormError message={errors.addressLine2?.message} />
        </FormItem>

        <FormItem>
          <FieldLabel htmlFor="city" required>Місто</FieldLabel>
          <Input
            id="city"
            autoComplete="address-level2"
            aria-invalid={!!errors.city || undefined}
            aria-required
            {...register('city', { required: 'Вкажіть місто.' })}
          />
          <FormError message={errors.city?.message} />
        </FormItem>

        <FormItem>
          <Label htmlFor="state">Область</Label>
          <Input id="state" autoComplete="address-level1" {...register('state')} />
          <FormError message={errors.state?.message} />
        </FormItem>

        <FormItem>
          <FieldLabel htmlFor="postalCode" required>Поштовий індекс</FieldLabel>
          <Input
            id="postalCode"
            autoComplete="postal-code"
            inputMode="numeric"
            aria-invalid={!!errors.postalCode || undefined}
            aria-required
            {...register('postalCode', { required: 'Вкажіть поштовий індекс.' })}
          />
          <FormError message={errors.postalCode?.message} />
        </FormItem>

        <FormItem>
          <FieldLabel htmlFor="country" required>Країна</FieldLabel>

          <Select
            {...register('country', {
              required: 'Оберіть країну.',
            })}
            onValueChange={(value) => {
              setValue('country', value, { shouldValidate: true })
            }}
            required
            defaultValue={initialData?.country || DEFAULT_COUNTRY}
          >
            <SelectTrigger id="country" className="w-full">
              <SelectValue placeholder="Країна" />
            </SelectTrigger>
            <SelectContent>
              {supportedCountries.map((country) => {
                const value = typeof country === 'string' ? country : country.value
                const fallbackLabel =
                  typeof country === 'string'
                    ? country
                    : typeof country.label === 'string'
                      ? country.label
                      : value
                const label = countryNames.of(value) ?? fallbackLabel

                return (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                )
              })}
            </SelectContent>
          </Select>
          <FormError message={errors.country?.message} />
        </FormItem>
      </div>

      <Button className="w-full sm:w-auto sm:min-w-40" type="submit">
        Зберегти адресу
      </Button>
    </form>
  )
}
