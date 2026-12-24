// A buyer's saved address (cabinet «Адреси») → the checkout's fields. The cabinet keeps the street with the house in one
// line («вул. Шевченка, 12, кв. 5»), the checkout asks for them apart. Uses lib/phone; used by
// components/checkout/useCheckoutForm. Test: tests/int/savedAddress.
import { formatPhone } from '@/lib/phone'
import type { Address } from '@/payload-types'

import type { CheckoutForm } from './options'

type Saved = Partial<
  Pick<
    Address,
    'firstName' | 'lastName' | 'phone' | 'city' | 'postalCode' | 'addressLine1' | 'addressLine2'
  >
>

const FLAT = /[,\s]+(?:кв|квартира)\.?\s*(\S+)$/iu
const HOUSE = /[,\s]+(?:буд|будинок)?\.?\s*(\d[\p{L}\d/-]*)$/iu

export function splitStreet(line: string): { street: string; house: string; apartment: string } {
  let street = line.trim()
  const apartment = FLAT.exec(street)?.[1] ?? ''
  if (apartment) street = street.replace(FLAT, '')
  const house = HOUSE.exec(street)?.[1] ?? ''
  if (house) street = street.replace(HOUSE, '')
  return { street, house, apartment }
}

/** The form with the saved address in its empty fields; the place goes in as a whole or not at all, never mixed with
 * one the buyer already has there. The carrier's directory id is found by the city's name (./DeliveryStep). */
export function withSavedAddress(f: CheckoutForm, a: Saved): CheckoutForm {
  const next = {
    ...f,
    fullName: f.fullName || [a.firstName, a.lastName].filter(Boolean).join(' '),
    phone: f.phone || (a.phone ? formatPhone(a.phone) : ''),
  }
  if (f.city || f.street || f.zip || !a.city) return next
  const parts = splitStreet(a.addressLine1 ?? '')
  const zip = (a.postalCode ?? '').replace(/\D/g, '')
  return {
    ...next,
    city: a.city.trim(),
    zip: zip.length === 5 ? zip : '',
    street: parts.street,
    house: parts.house,
    apartment: (a.addressLine2 ?? '').replace(/^\s*(?:кв|квартира)\.?\s*/iu, '') || parts.apartment,
  }
}
