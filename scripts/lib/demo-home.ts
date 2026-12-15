// The home page's final shape for the demo (last step of `pnpm seed:demo`, re-runnable): 9 selling sections in one
// order — hero + stories, the trust strip, «Що вам потрібно сьогодні?», «Фаворити клієнтів», «Що кажуть покупці» (real reviews), the quiz, the set
// builder, «Дивіться в дії», brands, the blog and FAQ. Drops what repeats another section: «Популярні категорії»
// (the tiles already lead to categories), «Чому варто обрати нас» (the trust strip says it), «Турбота в наборі»
// (the set builder) and «Суперфуди на сніданок» (a category tile). Blocks the list doesn't know keep their place
// at the end, so a manager's own blocks survive. Section rhythm: plain and beige bands alternate down the page —
// only the FAQ on the band (BANDS), the set builder is the one dark accent, the rest on white. (Bands under
// «Фаворити» and brands were tried 2026-12-04 and looked heavier: the user turned them down.)
// «Фаворити» as a bento (big hit + review + video). Eyebrows (EYEBROWS): a short line over each section heading, set only where the manager left it empty.
// Accent words (ACCENTS, accentHeadings) on the hero slides and four section headings.
// Also seedCategoryPhotos: lifestyle photos for the category tiles. Payload Local API.
import type { Payload } from 'payload'

type Block = {
  blockType: string
  heading?: string | null
  background?: string | null
  layout?: string | null
}

/** Sections left out of the demo home (by block type, or a product list by its heading). */
const DROP = (b: Block) =>
  b.blockType === 'categoryList' ||
  b.blockType === 'imageFeatures' ||
  (b.blockType === 'productList' && /Турбота в наборі|Суперфуди на сніданок/i.test(b.heading ?? ''))

/** The sections on the beige band (a product list: the first one only); every other known section is set to plain. */
const BANDS = new Set(['faq'])
// Every section with a «Фон секції» the demo sets: on the band if in BANDS, else plain
const TONED = new Set(['productList', 'brands', 'faq', 'categoryTiles', 'shortVideos', 'postsList'])

/** One accent word per hero slide and on four home sections (components/Accent: «*word*» in the serif italic),
 *  sparingly — the other headings stay plain. Only a heading still as imported is changed. */
const ACCENTS: Record<string, string> = {
  'Натуральна косметика для щоденного догляду': 'Натуральна косметика для щоденного *догляду*',
  'Почніть з готового набору': 'Почніть з готового *набору*',
  'Суперфуди на кожен день': 'Суперфуди на кожен *день*',
  'Набори для здоров’я й дому': 'Набори для здоров’я й *дому*',
  'Що вам потрібно сьогодні?': 'Що вам потрібно *сьогодні*?',
  'Фаворити клієнтів': 'Фаворити *клієнтів*',
  'Що кажуть покупці': 'Що кажуть *покупці*',
  'Корисне про здоров’я та дім': 'Корисне про здоров’я та *дім*',
}

/** Puts the accent words into the home's headings and hero slides (re-runnable). */
export function accentHeadings(layout: Record<string, unknown>[]) {
  for (const b of layout) {
    if (typeof b.heading === 'string' && ACCENTS[b.heading]) b.heading = ACCENTS[b.heading]
    for (const s of (b.slides ?? []) as { heading?: string | null }[])
      if (s.heading && ACCENTS[s.heading]) s.heading = ACCENTS[s.heading]
  }
}

/** The small line over a section heading (a product list: the first one only). */
const EYEBROWS: Record<string, string> = {
  categoryTiles: 'Каталог',
  productList: 'Бестселери',
  reviewsWall: 'Відгуки',
  shortVideos: 'Відео',
  brands: 'Виробники',
  postsList: 'Блог',
}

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
    // The FAQ on a beige rounded card (not a full-width band: the green newsletter band follows it)
    b.background =
      BANDS.has(b.blockType) && first ? (b.blockType === 'faq' ? 'card' : 'secondary') : 'none'
  }
  // The new look (2026-12-04): category tiles as a bento (one big tile), the blog as one big post + a list; the quiz and the set builder already
  // share a row because they stand next to each other (RenderBlocks)
  for (const b of layout) {
    if (b.blockType === 'categoryTiles') b.layout = 'bento'
    if (b.blockType === 'postsList') b.layout = 'featured'
  }
  // Social proof right after «Фаворити клієнтів»: the shop's real reviews (buyers' photos first) in a slider
  const wallAt = layout.findIndex((b) => b.blockType === 'reviewsWall')
  const wall = (wallAt > -1 ? layout.splice(wallAt, 1)[0] : { blockType: 'reviewsWall' }) as Block &
    Record<string, unknown>
  Object.assign(wall, { source: 'shop', heading: 'Що кажуть покупці', limit: 8 })
  const favourites = layout.findIndex((b) => b.blockType === 'productList')
  layout.splice(favourites > -1 ? favourites + 1 : layout.length, 0, wall)
  // «Фаворити клієнтів» as a bento: the top hit big, two small ones, a buyer's review and a video — the reel of
  // another product of this list out of «Дивіться в дії» (not the big tile's own; a manager's own video stays)
  const favList = layout.find((b) => b.blockType === 'productList') as
    (Block & Record<string, unknown>) | undefined
  const reels = ((
    layout.find((b) => b.blockType === 'shortVideos') as Record<string, unknown> | undefined
  )?.items ?? []) as { video?: number; poster?: number; title?: string; product?: number }[]
  if (favList) {
    const reel = reels.find((r) => /White Mandarin/i.test(r.title ?? '')) ?? reels[0]
    const bento = (favList.bento ?? {}) as Record<string, unknown>
    favList.layout = 'bento'
    favList.limit = 7
    if (reel?.video && (!bento.video || reels.some((r) => r.video === bento.video)))
      favList.bento = {
        video: reel.video,
        poster: reel.poster ?? null,
        title: 'Догляд щодня: легкі текстури без плівки',
        product: reel.product ?? null,
        showReview: true,
      }
  }
  let firstProducts = true
  for (const b of layout as (Block & { eyebrow?: string | null })[]) {
    const isFirst = b.blockType !== 'productList' || firstProducts
    if (b.blockType === 'productList') firstProducts = false
    if (isFirst && EYEBROWS[b.blockType] && !b.eyebrow) b.eyebrow = EYEBROWS[b.blockType]
    // The blog's heading says more than «Блог» once the eyebrow says it
    if (b.blockType === 'postsList' && (!b.heading || b.heading === 'Блог'))
      b.heading = 'Корисне про здоров’я та дім'
  }
  accentHeadings(layout as unknown as Record<string, unknown>[])
  await payload.update({
    collection: 'pages',
    id: home.id,
    data: { layout, _status: 'published' } as never,
    overrideAccess: true,
    context,
  })
  return `home page: ${layout.length} sections (${layout.map((b) => b.blockType).join(', ')})`
}

/** Lifestyle photos for the home's category tiles and the mega menu (the import's own are packshots), by the
 *  category's title → a picture already in the media library (theme slides, brand pages). Re-runnable. */
const CATEGORY_PHOTOS: Record<string, string> = {
  'Здоров’я': 'theme-about-image-1.webp',
  Краса: 'theme-slide_1_desk.webp',
  'Для дому': 'theme-greenmax2.png',
  Суперфуди: 'theme-1.png',
  // Subcategories (the mega menu's thumbnails): the brands' own lifestyle shots
  Фітокомплекси: 'theme-phyto1.png',
  Нутрієнти: 'theme-phyto4.png',
  'Детокс і очищення': 'theme-prohealthy2_1.jpg',
  'Протеїнові коктейлі': 'theme-prohealthy1_1.jpg',
  'Здоров’я зубів': 'theme-biox3.png',
  'Прання та плями': 'theme-greenmax3.png',
  'Для кухні': 'theme-greenmax2.png',
  'Ванна та прибирання': 'theme-greenmax1.png',
  'Догляд за обличчям': 'theme-wm3.png',
  'Догляд за тілом': 'theme-wm4.png',
  'Колаген та Anti-Age': 'theme-wm2.png',
}

export async function seedCategoryPhotos(
  payload: Payload,
  context: Record<string, unknown>,
): Promise<string> {
  let done = 0
  for (const [title, filename] of Object.entries(CATEGORY_PHOTOS)) {
    const [cat, media] = await Promise.all([
      payload.find({
        collection: 'categories',
        where: { title: { equals: title } },
        limit: 1,
        depth: 0,
        overrideAccess: true,
      }),
      payload.find({
        collection: 'media',
        where: { filename: { equals: filename } },
        limit: 1,
        depth: 0,
        overrideAccess: true,
      }),
    ])
    if (!cat.docs[0] || !media.docs[0]) continue
    await payload.update({
      collection: 'categories',
      id: cat.docs[0].id,
      data: { image: media.docs[0].id },
      overrideAccess: true,
      context,
    })
    done++
  }
  return `category photos: ${done} of ${Object.keys(CATEGORY_PHOTOS).length}`
}
