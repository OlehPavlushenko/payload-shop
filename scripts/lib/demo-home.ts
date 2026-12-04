// The home page's final shape for the demo (last step of `pnpm seed:demo`, re-runnable): 9 selling sections in one
// order — hero + stories, the trust strip, «Що вам потрібно сьогодні?», «Фаворити клієнтів», the quiz, the set
// builder, «Дивіться в дії», brands, the blog and FAQ. Drops what repeats another section: «Популярні категорії»
// (the tiles already lead to categories), «Чому варто обрати нас» (the trust strip says it), «Турбота в наборі»
// (the set builder) and «Суперфуди на сніданок» (a category tile). Blocks the list doesn't know keep their place
// at the end, so a manager's own blocks survive. Section rhythm: plain and beige bands alternate down the page —
// only the FAQ on the band (BANDS), the set builder is the one dark accent, the rest on white. (Bands under
// «Фаворити» and brands were tried 2026-12-04 and looked heavier: the user turned them down.)
// Payload Local API.
import type { Payload } from 'payload'

type Block = { blockType: string; heading?: string | null; background?: string | null }

/** Sections left out of the demo home (by block type, or a product list by its heading). */
const DROP = (b: Block) =>
  b.blockType === 'categoryList' ||
  b.blockType === 'imageFeatures' ||
  (b.blockType === 'productList' && /Турбота в наборі|Суперфуди на сніданок/i.test(b.heading ?? ''))

/** The sections on the beige band (a product list: the first one only); every other known section is set to plain. */
const BANDS = new Set(['faq'])
// Every section with a «Фон секції» the demo sets: on the band if in BANDS, else plain
const TONED = new Set(['productList', 'brands', 'faq', 'categoryTiles', 'shortVideos', 'postsList'])

const ORDER = [
  'heroSlider',
  'stories',
  'trustBar',
  'categoryTiles',
  'productList',
  'quizTeaser',
  'bundleTeaser',
  'shortVideos',
  'brands',
  'postsList',
  'faq',
]

export async function curateDemoHome(
  payload: Payload,
  context: Record<string, unknown>,
): Promise<string> {
  const { docs } = await payload.find({
    collection: 'pages',
    where: { slug: { equals: 'home' } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const home = docs[0]
  if (!home) return 'home page: not found'
  const blocks = ((home.layout ?? []) as Block[]).filter((b) => !DROP(b))
  const rank = (b: Block) => {
    const i = ORDER.indexOf(b.blockType)
    return i < 0 ? ORDER.length : i
  }
  // Stable sort: equal ranks (e.g. two product lists) keep their order
  const layout: Block[] = blocks
    .map((b, i) => ({ b, i }))
    .sort((x, y) => rank(x.b) - rank(y.b) || x.i - y.i)
    .map((x) => x.b)
  let firstList = true
  for (const b of layout) {
    if (!TONED.has(b.blockType)) continue
    const first = b.blockType !== 'productList' || firstList
    if (b.blockType === 'productList') firstList = false
    b.background = BANDS.has(b.blockType) && first ? 'secondary' : 'none'
  }
  await payload.update({
    collection: 'pages',
    id: home.id,
    data: { layout, _status: 'published' } as never,
    overrideAccess: true,
    context,
  })
  return `home page: ${layout.length} sections (${layout.map((b) => b.blockType).join(', ')})`
}
