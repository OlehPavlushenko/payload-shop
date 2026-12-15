// lib/checkout/npName — names Nova Poshta accepts (Cyrillic, apostrophe, hyphen); Latin names spelled in Ukrainian. Vitest.
import { describe, expect, it } from 'vitest'

import { npName } from '@/lib/checkout/npName'

describe('npName', () => {
  it.each([
    ['Oleg Pavlushenko', 'Олег Павлушенко'],
    ['Olena Kovalenko', 'Олена Коваленко'],
    ['Andriy Shevchenko', 'Андрій Шевченко'],
    ['Yulia Tymoshchuk', 'Юля Тимощук'],
    ['Олена Коваленко', 'Олена Коваленко'],
    ['Мар’яна Кос-Анатольська', "Мар'яна Кос-Анатольська"],
    ['Іван 2 Петренко.', 'Іван Петренко'],
  ])('%s → %s', (raw, want) => expect(npName(raw)).toBe(want))
})
