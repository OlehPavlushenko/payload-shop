// @vitest-environment node
// Integration test (vitest, `pnpm test:int`): search with typos (lib/search/fuzzy.server) on a small made-up
// vocabulary — a wrong / missing / extra / swapped letter, the start of a word, the wrong keyboard layout both ways,
// words that are fine stay, short words and numbers are left alone, frequent words win ties. No database.
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/cache', () => ({ unstable_cache: (f: unknown) => f }))

const { buildVocabulary, correctWith, distance, swapLayout } =
  await import('@/lib/search/fuzzy.server')

const vocab = buildVocabulary([
  'Денний крем Age Control',
  'Нічний крем Age Control',
  'Collagen Active, морський колаген',
  'Сироватка з ніацинамідом',
  'Гель для душу Mood Pleasure',
  'Протеїновий коктейль Mix Protein Slim',
  'Магній B6',
  'Здоров’я',
  'Кремнієва вода',
  'Колагеном зволожує',
  'З колагеном і вітаміном C',
  'Крем з колагеном',
])

describe('distance', () => {
  it('counts a swap of two letters as one', () => {
    expect(distance('колагне', 'колаген', 2)).toBe(1)
    expect(distance('крем', 'крем', 1)).toBe(0)
    expect(distance('абв', 'вгдеж', 1)).toBe(2)
  })
})

describe('correctWith', () => {
  it('fixes one wrong, missing or extra letter', () => {
    expect(correctWith('кром', vocab)).toBe('крем')
    expect(correctWith('колген', vocab)).toBe('колаген')
    expect(correctWith('сироватька', vocab)).toBe('сироватка')
    expect(correctWith('колагне', vocab)).toBe('колаген')
  })
  it('fixes two letters in a long word', () => {
    expect(correctWith('ніоцинамидом', vocab)).toBe('ніацинамідом')
  })
  it('prefers a whole word to the start of a longer, more frequent one', () => {
    expect(correctWith('кологен', vocab)).toBe('колаген')
  })
  it('matches the start of a longer word', () => {
    expect(correctWith('колог', vocab)).toBe('колаген')
  })
  it('reads the wrong keyboard layout', () => {
    expect(swapLayout('rhtv')).toBe('крем')
    expect(correctWith('rhtv', vocab)).toBe('крем')
    expect(correctWith('сщддфпут', vocab)).toBe('collagen')
  })
  it('keeps what is fine', () => {
    expect(correctWith('крем', vocab)).toBeNull()
    expect(correctWith('денний крем', vocab)).toBeNull()
    expect(correctWith('здоров’я', vocab)).toBeNull()
    expect(correctWith("здоров'я", vocab)).toBeNull()
    expect(correctWith('b6', vocab)).toBeNull()
  })
  it('fixes only the wrong word of several', () => {
    expect(correctWith('нічний кром', vocab)).toBe('нічний крем')
  })
  it('leaves words with no close shop word', () => {
    expect(correctWith('телевізор', vocab)).toBeNull()
  })
})
