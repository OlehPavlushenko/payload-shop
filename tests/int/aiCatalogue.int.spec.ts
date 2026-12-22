// Which products of a big shop the AI sees (lib/ai/catalogueRank): the buyer's words, the quiz values and the price
// limit bring the right products first, every section stays represented, the list never exceeds its size. Vitest.
import { describe, expect, it } from 'vitest'

import { askedRoots, priceLimit, rankCatalogue, type RankItem } from '@/lib/ai/catalogueRank'

const item = (id: number, over: Partial<RankItem> = {}): RankItem => ({
  id,
  title: `Товар ${id}`,
  subtitle: '',
  sections: ['Інше'],
  form: null,
  purposes: [],
  features: [],
  price: 50000,
  available: true,
  rating: 0,
  ...over,
})
/** 1000 plain products, then the given ones at the end of the alphabet and the id list. */
const shop = (...extra: RankItem[]) => [
  ...Array.from({ length: 1000 }, (_, i) => item(i + 1, { sections: [`Розділ ${i % 20}`] })),
  ...extra,
]

describe('rankCatalogue', () => {
  it('puts what the buyer asked about first, whatever its place in the shop', () => {
    const ids = rankCatalogue(
      shop(
        item(2001, { subtitle: 'підтримка суглобів' }),
        item(2002, { title: 'Колаген для суглобів' }),
      ),
      { text: 'щось для суглобів' },
      100,
    )
    expect(ids.slice(0, 2)).toEqual([2002, 2001])
    expect(ids).toHaveLength(100)
    expect(new Set(ids).size).toBe(100)
  })
  it('«для», «щось» and the like pull nothing up', () => {
    const ids = rankCatalogue(
      shop(
        item(2001, { title: 'Засіб для ванної', sections: ['Для дому'] }),
        item(2002, { title: 'Колаген', subtitle: 'суглоби' }),
      ),
      { text: 'Добрий день, порадьте щось для суглобів' },
      50,
    )
    expect(ids[0]).toBe(2002)
  })
  it.each([
    ['купити омегу', 'Омега-3'],
    ['щось для сну', 'Сон і нерви'],
    ['зубну пасту', 'Зубна паста'],
    ["щось для пам'яті", 'Памʼять і мозок'],
    ['креми з олією', 'Олія в кремі'],
  ])('«%s» finds «%s»', (text, title) => {
    expect(rankCatalogue(shop(item(2001, { title })), { text }, 100)[0]).toBe(2001)
  })
  it('an apostrophe matches any kind of it in the descriptions', () => {
    expect([...askedRoots("для пам'яті")]).toEqual([['памят', 'пам_ят']])
  })
  it('a word only a description has brings its product, after the ones that carry it in the title', () => {
    const ids = rankCatalogue(
      shop(item(2001), item(2002, { title: 'Енергія дня' })),
      { text: 'енергія' },
      50,
      new Map([['енерг', new Set([2001])]]),
    )
    expect(ids.slice(0, 2)).toEqual([2002, 2001])
  })
  it('a question no word of which is in the shop gets the best rated of every section', () => {
    const ids = rankCatalogue(
      shop(item(3001, { sections: ['Розділ 3'], rating: 5 })),
      { text: 'млявість' },
      40,
    )
    expect(ids).toContain(3001)
    expect(new Set(ids.filter((i) => i <= 1000).map((i) => (i - 1) % 20)).size).toBe(20)
  })
  it('prefers products within the price and in stock', () => {
    const serum = { title: 'Сироватка' }
    const ids = rankCatalogue(
      shop(
        item(4001, { ...serum, price: 200000 }),
        item(4002, { ...serum, available: false }),
        item(4003, serum),
      ),
      { text: 'сироватка до 1000 грн' },
      50,
    )
    expect(ids.slice(0, 3)).toEqual([4003, 4002, 4001])
  })
  it('the quiz: matching values first, nothing sold out or over the limit', () => {
    const energy = { purposes: ['energy'] }
    const ids = rankCatalogue(
      shop(
        item(5001, energy),
        item(5002, { ...energy, form: 'capsules' }),
        item(5003, { ...energy, available: false }),
        item(5004, { ...energy, price: 200000 }),
      ),
      { purposes: ['energy'], forms: ['capsules'], maxPrice: 1000, buyableOnly: true },
      100,
    )
    expect(ids.slice(0, 2)).toEqual([5002, 5001])
    expect(ids).not.toContain(5003)
    expect(ids).not.toContain(5004)
  })
})

describe('priceLimit', () => {
  it('reads a limit in hryvnias and nothing else', () => {
    expect(priceLimit('щось для суглобів до 1000 грн')).toBe(1000)
    expect(priceLimit('не дорожче 1 500')).toBe(1500)
    expect(priceLimit('до 50 ₴')).toBe(50)
    expect(priceLimit('курс до 30 днів')).toBeNull()
    expect(priceLimit('до 120 капсул')).toBeNull()
    expect(priceLimit('до 1000 для суглобів')).toBe(1000)
    expect(priceLimit('а якщо до 1500 грн?. щось до 500 грн')).toBe(1500)
    expect(priceLimit('вітамін С до 1000 мг')).toBeNull()
    expect(priceLimit('до 500 грам')).toBeNull()
    expect(priceLimit('до 100 порцій')).toBeNull()
    expect(priceLimit('крем для обличчя')).toBeNull()
  })
})
