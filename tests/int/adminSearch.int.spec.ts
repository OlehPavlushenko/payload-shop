// lib/admin/search — the admin's quick search (Ctrl+K): what a typed query means (order number with or without «№»,
// a phone in any form as the digits inside «+380 67 123 45 67», a ТТН, a name's case forms for SQLite LIKE) and the
// links a role may open (menu by job, switched-off features hidden). Vitest.
import { describe, expect, it } from 'vitest'

import { matchLinks, parseQuery, searchLinks } from '@/lib/admin/search'

describe('parseQuery: order numbers', () => {
  it.each([
    ['1042', 1042],
    ['№1042', 1042],
    ['№ 1042', 1042],
    ['#1042', 1042],
    ['  1042 ', 1042],
  ])('%s → %s', (q, n) => expect(parseQuery(q).number).toBe(n))
  it.each(['10423456789', 'Іван', '1042 Іван', ''])('%s → no number', (q) =>
    expect(parseQuery(q).number).toBeNull(),
  )
})

describe('parseQuery: phones', () => {
  it.each([
    ['0671234567', '380671234567'],
    ['067 123 45 67', '380671234567'],
    ['+380 67 123 45 67', '380671234567'],
    ['+38 (067) 123-45-67', '380671234567'],
    ['380671234567', '380671234567'],
  ])('a whole number %s → %s', (q, d) => expect(parseQuery(q).phone).toBe(d))
  it.each([
    ['067 123', '67123'],
    ['1234567', '1234567'],
    ['38067', '38067'],
  ])('a part %s → %s', (q, d) => expect(parseQuery(q).phone).toBe(d))
  it('too short or not digits → no phone', () => {
    expect(parseQuery('123').phone).toBeNull()
    expect(parseQuery('Петренко').phone).toBeNull()
  })
})

describe('parseQuery: ТТН and names', () => {
  it('a long digit run is also looked for as a ТТН', () => {
    expect(parseQuery('20450012345678').waybill).toBe('20450012345678')
    expect(parseQuery('2045 0012 3456 78').waybill).toBe('20450012345678')
    expect(parseQuery('1042').waybill).toBeNull()
  })
  it('a name gets the case forms SQLite LIKE needs for Cyrillic', () => {
    const { forms, phone, number } = parseQuery('іван петренко')
    expect(forms).toEqual(
      expect.arrayContaining(['іван петренко', 'Іван петренко', 'Іван Петренко', 'ІВАН ПЕТРЕНКО']),
    )
    expect(phone).toBeNull()
    expect(number).toBeNull()
  })
})

describe('searchLinks: by role', () => {
  it('a manager gets orders and «Нове замовлення», no content actions', () => {
    const { sections, actions } = searchLinks(
      ['orders', 'reviews', 'analytics', 'staff', 'remarks'],
      [],
    )
    expect(sections.map((s) => s.label)).toContain('Замовлення')
    expect(actions.map((a) => a.label)).toEqual(['Нове замовлення'])
  })
  it('a content manager gets no orders, but «Додати товар» and «Новий промокод»', () => {
    const { sections, actions } = searchLinks(
      ['content', 'reviews', 'analytics', 'staff', 'remarks'],
      [],
    )
    expect(sections.map((s) => s.label)).not.toContain('Замовлення')
    expect(actions.map((a) => a.label)).toEqual(
      expect.arrayContaining(['Додати товар', 'Новий промокод']),
    )
    expect(actions.map((a) => a.label)).not.toContain('Нове замовлення')
  })
  it('a switched-off feature hides its link', () => {
    const on = searchLinks(['orders', 'staff'], []).sections.map((s) => s.href)
    const off = searchLinks(['orders', 'staff'], ['recovery']).sections.map((s) => s.href)
    expect(on).toContain('/admin/recovery')
    expect(off).not.toContain('/admin/recovery')
  })
  it('matchLinks: every word in the label or its place; top places when empty', () => {
    const { sections } = searchLinks(['owner', 'orders', 'content', 'staff'], [])
    expect(matchLinks(sections, 'промокод').map((l) => l.label)).toContain('Знижки й промокоди')
    expect(matchLinks(sections, 'тема сайту').map((l) => l.label)).toEqual(['Тема й логотип'])
    expect(matchLinks(sections, '').every((l) => l.top)).toBe(true)
  })
})
