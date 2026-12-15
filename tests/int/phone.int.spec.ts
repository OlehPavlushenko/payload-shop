// lib/phone — the one place Ukrainian numbers are normalised (SMS / Viber, chat contact, ads matching, forms). Vitest.
import { describe, expect, it } from 'vitest'

import { formatPhone, phone380 } from '@/lib/phone'

describe('phone380', () => {
  it.each([
    ['067 123 45 67', '380671234567'],
    ['+38 (067) 123-45-67', '380671234567'],
    ['80671234567', '380671234567'],
    ['380671234567', '380671234567'],
    ['671234567', '380671234567'],
  ])('%s → %s', (raw, want) => expect(phone380(raw)).toBe(want))
  it.each(['', null, '12345', '+48 601 234 567', '3806712345678'])('%s → null', (raw) =>
    expect(phone380(raw)).toBeNull(),
  )
})

describe('formatPhone', () => {
  it('formats a whole number and keeps a partial one partial', () => {
    expect(formatPhone('0671234567')).toBe('+380 67 123 45 67')
    expect(formatPhone('067')).toBe('+380 67')
    expect(formatPhone('')).toBe('')
  })
})
