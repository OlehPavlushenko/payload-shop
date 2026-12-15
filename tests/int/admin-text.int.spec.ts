// @vitest-environment node
// Integration test (vitest, `pnpm test:int`): text helpers of the admin — addresses from Cyrillic titles
// (lib/slug: the Ukrainian transliteration, «ye/yi/yu/ya» at a word's start, apostrophes dropped), the guide's
// Markdown (lib/admin/guide: title, sections with ids, lists with continuation lines, bold / code / links, unsafe
// links kept as text) and hryvnia formatting (lib/admin/format).
import { describe, expect, it } from 'vitest'

import { parseGuide } from '@/lib/admin/guide'
import { uahExact, uahWhole } from '@/lib/admin/format'
import { slugify } from '@/lib/slug'

describe('slugify', () => {
  it('transliterates Ukrainian titles', () => {
    expect(slugify('Тестова олія для огляду')).toBe('testova-oliia-dlia-ohliadu')
    expect(slugify('Олії для тіла')).toBe('olii-dlia-tila')
    expect(slugify('Щастя та Юлія')).toBe('shchastia-ta-yuliia')
    expect(slugify('Згорани, м’ята')).toBe('zghorany-miata')
    expect(slugify('Їжак Єнот')).toBe('yizhak-yenot')
  })
  it('keeps Latin and numbers, drops the rest', () => {
    expect(slugify('Melanin+ 500 мл')).toBe('melanin-500-ml')
    expect(slugify('  ---  ')).toBe('')
  })
})

describe('guide markdown', () => {
  const g = parseGuide(`<!-- note -->
# Як працювати

Абзац **жирний** і \`код\` та [посилання](/admin/help).

## Перший розділ

- пункт один
  продовження
- пункт [погане](javascript:alert(1))

1. крок
`)
  it('reads the title, sections and lists', () => {
    expect(g.title).toBe('Як працювати')
    expect(g.blocks.map((b) => b.kind)).toEqual(['p', 'h2', 'ul', 'ol'])
    const ul = g.blocks[2] as { items: { kind: string; text: string }[][] }
    expect(ul.items[0].map((x) => x.text).join('')).toBe('пункт один продовження')
    expect(ul.items[1].some((x) => x.kind === 'link')).toBe(false)
    const p = g.blocks[0] as { text: { kind: string }[] }
    expect(p.text.map((x) => x.kind)).toEqual([
      'text',
      'bold',
      'text',
      'code',
      'text',
      'link',
      'text',
    ])
  })
})

describe('hryvnias', () => {
  it('formats whole and exact sums', () => {
    expect(uahWhole(1248000).replace(/\s/g, ' ')).toBe('12 480 ₴')
    expect(uahExact(54910).replace(/\s/g, ' ')).toBe('549,10 ₴')
    expect(uahExact(54900).replace(/\s/g, ' ')).toBe('549 ₴')
  })
})
