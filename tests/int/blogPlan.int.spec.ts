// «План блогу» (lib/blog/plan, lib/ai/article.server, lib/blog/mentions): when the next draft is due, which topics are
// repeats, invented links dropped, the «Товари» block before the summary, products an article mentions.
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/ai.server', () => ({ askAI: vi.fn(), REFUSED: 'refused' }))
const { keepKnownLinks, withProducts } = await import('@/lib/ai/article.server')
const { mentions } = await import('@/lib/blog/mentions')
const { nextDraftDay, nextDraftDayShown, sameTopic } = await import('@/lib/blog/plan')

const at = (s: string) => new Date(s)

describe('nextDraftDay', () => {
  it('today when nothing was written yet, Monday at the weekend', () => {
    expect(nextDraftDay('1', null, at('2026-12-28T08:00:00Z'))).toBe('2026-12-28')
    expect(nextDraftDay('1', null, at('2026-12-26T08:00:00Z'))).toBe('2026-12-28')
  })
  it('a week later, or 3 days with two a week', () => {
    const monday = at('2026-12-28T09:00:00Z')
    expect(nextDraftDay('1', monday, at('2026-12-29T09:00:00Z'))).toBe('2027-01-04')
    expect(nextDraftDay('2', monday, at('2026-12-29T09:00:00Z'))).toBe('2026-12-31')
    // Thursday + 3 = Sunday → Monday
    expect(nextDraftDay('2', at('2026-12-31T09:00:00Z'), at('2027-01-01T09:00:00Z'))).toBe(
      '2027-01-04',
    )
  })
  it('late: today', () => {
    expect(nextDraftDay('1', at('2026-12-01T09:00:00Z'), at('2026-12-29T09:00:00Z'))).toBe(
      '2026-12-29',
    )
  })
  it('the page: after the morning run the next draft is tomorrow', () => {
    expect(nextDraftDayShown('1', null, new Date(2026, 11, 28, 8))).toBe('2026-12-28')
    expect(nextDraftDayShown('1', null, new Date(2026, 11, 28, 14))).toBe('2026-12-29')
  })
  it('counts Kyiv days', () => {
    // 23:30 UTC on Sunday is Monday in Kyiv
    expect(nextDraftDay('1', null, at('2026-12-27T23:30:00Z'))).toBe('2026-12-28')
  })
})

describe('sameTopic', () => {
  it('the same question in other words and cases', () => {
    expect(
      sameTopic('Який сортер обрати дитині в 2 роки?', 'Як обрати сортер для дитини 2 роки'),
    ).toBe(true)
  })
  it('different questions', () => {
    expect(
      sameTopic('Який сортер обрати дитині в 2 роки?', 'Що подарувати дитині на Миколая?'),
    ).toBe(false)
    expect(sameTopic('Сортер', 'Який сортер обрати дитині в 2 роки?')).toBe(false)
    expect(sameTopic('', '')).toBe(false)
  })
})

describe('the article', () => {
  it('keeps only the links we gave', () => {
    const html =
      '<p><a href="/products/burger">Бургер</a> і <a class="x" href="/products/vyhadka">Вигадка</a>, <a href="https://a.b">сайт</a></p>'
    expect(keepKnownLinks(html, new Set(['/products/burger']))).toBe(
      '<p><a href="/products/burger">Бургер</a> і Вигадка, сайт</p>',
    )
  })
  it('puts the products before the summary, and mentions() finds them', () => {
    const h2 = { type: 'heading', tag: 'h2' }
    const link = { type: 'link', fields: { url: '/products/burger' } }
    const c = withProducts({ root: { children: [link, h2, { type: 'paragraph' }, h2] } }, [7, 9])
    expect(c.root.children.map((n) => n.type)).toEqual([
      'link',
      'heading',
      'paragraph',
      'block',
      'heading',
    ])
    expect(mentions(c)).toEqual({ ids: [7, 9], slugs: ['burger'] })
    expect(withProducts({ root: { children: [h2] } }, []).root.children).toHaveLength(1)
  })
})
