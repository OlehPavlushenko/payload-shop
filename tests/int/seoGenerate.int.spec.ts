// «Згенерувати» for the SEO fields without the AI (lib/seo/generate.server): with a fixed random sequence the titles and
// descriptions for a product, a category, a brand, a post, the home page and a page are pinned by a snapshot (5 clicks
// each), every one within the length limits when the facts allow; the facts for the AI writers and the preview URLs too.
// The AI and the Payload Local API are faked.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/ai.server', () => ({ askAI: vi.fn(async () => ({ ok: false })) }))
vi.mock('@/utilities/getURL', () => ({ getServerSideURL: () => 'https://shop.test' }))

const { generateTitle, generateDescription, generateURL, seoFacts, TITLE, DESCRIPTION } =
  await import('@/lib/seo/generate.server')

// A seeded generator (mulberry32): the same «random» clicks every run
let seed = 1
const random = () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

const payload = {
  find: vi.fn(async ({ collection, where }: { collection: string; where?: unknown }) => {
    if (collection === 'categories' && JSON.stringify(where).includes('section'))
      return { docs: [{ title: 'Здоров’я' }, { title: 'Краса' }, { title: 'Дім' }] }
    if (collection === 'categories')
      return {
        docs: [
          { title: 'CHOICE', kind: 'brand' },
          { title: 'Фітокомплекси', kind: 'category' },
        ],
      }
    if (collection === 'products') return { docs: [{ priceInUAH: 34500 }] }
    return { docs: [] }
  }),
  count: vi.fn(async () => ({ totalDocs: 17 })),
  findGlobal: vi.fn(async () => ({
    about: 'Магазин натуральних продуктів CHOICE. Доставляємо по всій Україні за 1–2 дні.',
  })),
}
const req = { payload, user: { id: 1 } }

const text = (s: string) => ({
  root: { children: [{ type: 'paragraph', children: [{ type: 'text', text: s }] }] },
})
const docs: [string, string, Record<string, unknown>][] = [
  [
    'product',
    'products',
    {
      title: 'Фітокомплекс для імунітету Імуно Актив',
      slug: 'imuno-aktyv',
      categories: [1, 2],
      priceInUAH: 89000,
      ratingAvg: 4.8,
      ratingCount: 23,
      landing: {
        volume: '60 капсул',
        subtitle: 'Підтримує захисні сили організму восени й узимку.',
      },
      description: text('Рослинні екстракти ехінацеї та шипшини. Без цукру і барвників.'),
      meta: { title: 'Імуно Актив — купити', description: '' },
    },
  ],
  [
    'category',
    'categories',
    {
      id: 5,
      title: 'Фітокомплекси',
      slug: 'fitokompleksy',
      kind: 'category',
      description: 'Комплекси з трав для щоденної підтримки організму.',
    },
  ],
  ['brand', 'categories', { id: 7, title: 'CHOICE', slug: 'choice', kind: 'brand' }],
  [
    'post',
    'posts',
    {
      title: 'Як зміцнити імунітет узимку',
      slug: 'imunitet-vzymku',
      excerpt: 'Прості звички, які допомагають рідше хворіти.',
      content: text('Сон, вода і рух. Овочі щодня. Вітамін D за порадою лікаря.'),
    },
  ],
  ['home', 'pages', { title: 'Головна', slug: 'home', layout: [] }],
  [
    'page',
    'pages',
    {
      title: 'Доставка та оплата',
      slug: 'delivery-and-payment',
      hero: {
        richText: text('Нова пошта, Укрпошта і самовивіз. Оплата карткою або при отриманні.'),
      },
    },
  ],
]

beforeEach(() => {
  seed = 1
  vi.spyOn(Math, 'random').mockImplementation(random)
  process.env.SITE_NAME = 'BioHarmony'
})
afterEach(() => vi.restoreAllMocks())

describe('SEO «Згенерувати» without the AI', () => {
  for (const [name, slug, doc] of docs) {
    it(`${name}: titles, descriptions, facts and URL`, async () => {
      const args = { collectionConfig: { slug }, doc, req } as never
      const titles: string[] = []
      const descriptions: string[] = []
      for (let i = 0; i < 5; i++) {
        titles.push(await generateTitle(args))
        descriptions.push(await generateDescription(args))
      }
      for (const t of titles) expect(t.length).toBeLessThanOrEqual(TITLE.max)
      for (const d of descriptions) expect(d.length).toBeLessThanOrEqual(DESCRIPTION.max)
      expect({
        titles,
        descriptions,
        facts: await seoFacts(args),
        url: generateURL(args),
      }).toMatchSnapshot()
    })
  }
})
