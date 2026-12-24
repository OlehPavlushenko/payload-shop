// lib/checkout/savedAddress: how the cabinet's address lands in the checkout's fields.
import { describe, expect, it } from 'vitest'

import { EMPTY_FORM } from '@/lib/checkout/options'
import { splitStreet, withSavedAddress } from '@/lib/checkout/savedAddress'

const SAVED = {
  firstName: 'Марія',
  lastName: 'Коваль',
  phone: '0501112233',
  city: 'Львів',
  postalCode: '79000',
  addressLine1: 'вул. Шевченка, 12-А',
  addressLine2: 'кв. 5',
}

describe('saved address in the checkout', () => {
  it.each([
    ['вул. Шевченка, 12', 'вул. Шевченка', '12', ''],
    ['вул. Січових Стрільців 14/2, кв. 7', 'вул. Січових Стрільців', '14/2', '7'],
    ['просп. Миру, буд. 3А', 'просп. Миру', '3А', ''],
    ['вул. 8 Березня', 'вул. 8 Березня', '', ''],
    ['вул. 8 Березня, 5', 'вул. 8 Березня', '5', ''],
  ])('%s', (line, street, house, apartment) =>
    expect(splitStreet(line)).toEqual({ street, house, apartment }),
  )
  it('fills an empty form', () => {
    expect(withSavedAddress(EMPTY_FORM, SAVED)).toMatchObject({
      fullName: 'Марія Коваль',
      phone: '+380 50 111 22 33',
      city: 'Львів',
      zip: '79000',
      street: 'вул. Шевченка',
      house: '12-А',
      apartment: '5',
    })
  })
  it('keeps what the buyer has and never mixes two places', () => {
    const f = withSavedAddress({ ...EMPTY_FORM, phone: '0670000000', city: 'Київ' }, SAVED)
    expect(f).toMatchObject({ phone: '0670000000', city: 'Київ', street: '', house: '', zip: '' })
  })
})
