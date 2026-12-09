// The checkout's «Можливо, gmail.com?» hint (lib/emailTypos). Runs with vitest (`pnpm test:int`).
import { describe, expect, it } from 'vitest'

import { emailSuggestion } from '@/lib/emailTypos'

describe('emailSuggestion', () => {
  it('fixes common typos in big mail domains', () => {
    expect(emailSuggestion('test.buyer@gmial.con')).toBe('test.buyer@gmail.com')
    expect(emailSuggestion('olena@gmail.co')).toBe('olena@gmail.com')
    expect(emailSuggestion('ivan@ukr.ner')).toBe('ivan@ukr.net')
    expect(emailSuggestion('a@outlok.com')).toBe('a@outlook.com')
  })
  it('leaves right and unknown domains alone', () => {
    expect(emailSuggestion('olena@gmail.com')).toBeNull()
    expect(emailSuggestion('olena@i.ua')).toBeNull()
    expect(emailSuggestion('boss@bioharmony.com.ua')).toBeNull()
    expect(emailSuggestion('not an email')).toBeNull()
  })
})
