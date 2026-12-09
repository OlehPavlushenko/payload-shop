// Cities typed in Latin letters at the checkout become Ukrainian before the Nova Poshta search
// (lib/checkout/carriers.server cyrillicCity). Runs with vitest (`pnpm test:int`), no network.
import { describe, expect, it } from 'vitest'

import { cyrillicCity } from '@/lib/checkout/carriers.server'

describe('cyrillicCity', () => {
  it('knows the usual spellings of big cities and their starts', () => {
    expect(cyrillicCity('Kyiv')).toBe('Київ')
    expect(cyrillicCity('kiev')).toBe('Київ')
    expect(cyrillicCity('ODESSA')).toBe('Одеса')
    expect(cyrillicCity('khar')).toBe('Харків')
  })
  it('transliterates other names letter by letter', () => {
    expect(cyrillicCity('Fastiv')).toBe('фастів')
    expect(cyrillicCity('Zhmerynka')).toBe('жмеринка')
  })
  it('leaves Ukrainian text alone', () => {
    expect(cyrillicCity(' Київ ')).toBe('Київ')
  })
})
