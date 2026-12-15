// Demo content for the «Ще ідеї» features (called from scripts/seed-demo.ts, re-runnable):
// - a «До / після» block on the «Денний крем Age Control» page: the manufacturer's texture photo vs its «result»
//   picture (labelled as the manufacturer's material, not a buyer's before / after);
// - «Товари» inside three blog articles (blocks/ArticleProducts): protein shakes as two cards, superfoods as three,
//   the antiparasitic programme as one wide row;
// - mega menu promo tiles (Header global): a week's hit in «Здоровʼя» and «Для дому», «Подарункові сертифікати»
//   (/gift-card) in «Краса» (only items with a dropdown show them); «Широке меню з фото» on;
// - «Подарункові сертифікати» in the footer's «Буде цікаво» column;
// Each step replaces what it placed before. Payload Local API.
import type { Payload, RequestContext } from 'payload'

type Ctx = RequestContext

async function productByTitle(payload: Payload, title: string) {
  const { docs } = await payload.find({
    collection: 'products',
    where: { title: { equals: title } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
    draft: true,
  })
  return docs[0] ?? null
}

const mediaIdOf = (img: unknown) =>
  (img && typeof img === 'object'
    ? (img as { id: number }).id
    : (img as number | null | undefined)) ?? null

/** «До / після» on a cream's page: gallery photo 2 (texture) vs photo 7 (the manufacturer's «Результат»). */
export async function seedBeforeAfter(payload: Payload, ctx: Ctx) {
  const p = await productByTitle(payload, 'Денний крем Age Control')
  const gallery = p?.gallery ?? []
  const before = mediaIdOf(gallery[1]?.image)
  const after = mediaIdOf(gallery[6]?.image ?? gallery[gallery.length - 1]?.image)
  if (!p || !before || !after || before === after) return 'skipped'
  const layout = (p.layout ?? []).filter((b) => b.blockType !== 'beforeAfter')
  layout.unshift({
    blockType: 'beforeAfter',
    heading: 'Крем і результат',
    before,
    after,
    beforeLabel: 'Крем і текстура',
    afterLabel: 'Результат',
    start: 50,
    caption: 'Матеріали виробника CHOICE: потягніть повзунок, щоб порівняти.',
  } as never)
  await payload.update({
    collection: 'products',
    id: p.id,
    data: { layout } as never,
    overrideAccess: true,
    context: ctx,
  })
  return `on «${p.title}»`
}

// Products placed inside articles: slug → after which top-level node (index) → heading + product titles
const ARTICLE_PRODUCTS: { slug: string; after: number; heading: string; titles: string[] }[] = [
  {
    slug: 'snidanok-chy-vecheria-yakyi-proteyin-obraty',
    after: 2,
    heading: 'Коктейлі зі статті',
    titles: ['Mix Protein Control, протеїновий коктейль', 'Mix Protein Slim, протеїновий коктейль'],
  },
  {
    slug: 'superfudy-vzymku',
    after: 1,
    heading: 'Що додати до раціону',
    titles: [
      'Пророщені зерна в стіках',
      'Green Formula, суперфуд з водоростями',
      'Vegetable Norm, овочевий суперфуд',
    ],
  },
  {
    slug: 'antyparazytarna-prohrama-choice',
    after: 4,
    heading: 'Програма зі статті',
    titles: ['Антипаразитарний фітокомплекс'],
  },
]

type LexNode = { type: string; fields?: { blockType?: string }; [k: string]: unknown }

/** «Товари» blocks inside blog articles; earlier demo blocks are removed first. */
export async function seedArticleProducts(payload: Payload, ctx: Ctx) {
  let placed = 0
  for (const a of ARTICLE_PRODUCTS) {
    const { docs } = await payload.find({
      collection: 'posts',
      where: { slug: { equals: a.slug } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
    const post = docs[0]
    if (!post?.content) continue
    const ids: number[] = []
    for (const t of a.titles) {
      const p = await productByTitle(payload, t)
      if (p) ids.push(p.id)
    }
    if (!ids.length) continue
    const root = (post.content as unknown as { root: { children: LexNode[] } }).root
    const kids = root.children.filter(
      (n) => !(n.type === 'block' && n.fields?.blockType === 'articleProducts'),
    )
    const block: LexNode = {
      type: 'block',
      version: 2,
      format: '',
      fields: {
        id: `demo-${a.slug.slice(0, 12)}`,
        blockName: '',
        blockType: 'articleProducts',
        heading: a.heading,
        products: ids,
      } as never,
    }
    kids.splice(Math.min(a.after, kids.length), 0, block)
    root.children = kids
    await payload.update({
      collection: 'posts',
      id: post.id,
      data: { content: post.content } as never,
      overrideAccess: true,
      context: ctx,
    })
    placed++
  }
  return `${placed} articles`
}

// Mega menu promo tiles by menu item label: the product whose photo and page the tile shows, or a plain link
const MENU_PROMOS: {
  item: string
  eyebrow: string
  title: string
  product: string
  url?: string
  button: string
}[] = [
  {
    item: 'Здоров’я',
    eyebrow: 'Хіт тижня',
    title: 'Express Detox Box — мʼякий детокс за 7 днів',
    product: 'Express Detox Box',
    button: 'Дивитися',
  },
  {
    item: 'Краса',
    eyebrow: 'Подарунок',
    title: 'Подарунковий сертифікат на будь-яку суму',
    product: 'Start Box Beauty Complex',
    url: '/gift-card',
    button: 'Обрати суму',
  },
  {
    item: 'Для дому',
    eyebrow: 'Хіт тижня',
    title: 'Старі плями — геть, без хлору',
    product: 'Еко-плямовивідник спрей для старих плям',
    button: 'Дивитися',
  },
]

/** Mega menu promo tiles (replaced on every run) and «Широке меню з фото» on. */
export async function seedMegaMenu(payload: Payload, ctx: Ctx) {
  const header = await payload.findGlobal({ slug: 'header', depth: 0, overrideAccess: true })
  let placed = 0
  const navItems = []
  for (const item of header.navItems ?? []) {
    const cfg = MENU_PROMOS.find((m) => m.item === item.link?.label)
    let promo: unknown[] = []
    if (cfg) {
      const p = await productByTitle(payload, cfg.product)
      const image = mediaIdOf(p?.gallery?.[0]?.image)
      if (p && image) {
        promo = [
          {
            image,
            eyebrow: cfg.eyebrow,
            title: cfg.title,
            url: cfg.url ?? `/products/${p.slug}`,
            buttonLabel: cfg.button,
          },
        ]
        placed++
      }
    }
    navItems.push({ ...item, promo })
  }
  await payload.updateGlobal({
    slug: 'header',
    data: { navItems, megaPhotos: true } as never,
    overrideAccess: true,
    context: ctx,
  })
  return `${placed} promo tiles`
}

/** «Подарункові сертифікати» (/gift-card) in the footer's «Буде цікаво» column (or the first one), once. */
export async function seedFooterGiftCards(payload: Payload, ctx: Ctx) {
  const footer = await payload.findGlobal({ slug: 'footer', depth: 0, overrideAccess: true })
  const columns = footer.columns ?? []
  if (!columns.length) return 'no footer columns'
  if (columns.some((c) => (c.links ?? []).some((l) => l.link?.url === '/gift-card')))
    return 'already there'
  const at = Math.max(
    0,
    columns.findIndex((c) => /цікав/i.test(c.heading ?? '')),
  )
  const col = columns[at]
  const links = [...(col.links ?? [])]
  // After «Start Box» (the gift-like items), else at the end
  const after = links.findIndex((l) => /start box|набор/i.test(l.link?.label ?? ''))
  links.splice(after >= 0 ? after + 1 : links.length, 0, {
    link: { type: 'custom', url: '/gift-card', label: 'Подарункові сертифікати', newTab: false },
  } as never)
  columns[at] = { ...col, links }
  await payload.updateGlobal({
    slug: 'footer',
    data: { columns } as never,
    overrideAccess: true,
    context: ctx,
  })
  return `added to «${col.heading}»`
}
