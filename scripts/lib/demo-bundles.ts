// Demo «Збери свій набір» builders beside «детокс» (`pnpm seed:demo`, re-runnable): a beauty set (the «Краса»
// section), an eco home set (the «Для дому» section, up to 6 products) and a slimming programme (a product list:
// protein shakes, fibre, superfoods, the shaker in a colour — up to 2 of one product, variants on; no ready-made boxes). Builders are matched by slug: the admin's other builders
// and their edits to these stay; a missing one is added; an empty «Коротка назва» gets the demo one; the header gets «Збери
// набір» → /bundle after «Набори та програми». Uses the Payload Local API.
import type { Payload } from 'payload'

type Seed = { slug: string; title: string; short: string; text: string; category?: string; products?: string[]; slots: number; tiers: [number, number][]; repeat?: number; variants?: boolean }

const SEEDS: Seed[] = [
  {
    slug: 'beauty',
    title: 'Збери свій бʼюті-набір',
    short: 'Краса',
    text: 'Креми, скраби й гелі для душу — оберіть свій догляд для обличчя й тіла. Що більше різних засобів, то більша знижка.',
    category: 'krasa',
    slots: 5,
    tiers: [
      [3, 10],
      [4, 15],
      [5, 20],
    ],
  },
  {
    slug: 'eco-home',
    title: 'Еко-дім: набір для прибирання',
    short: 'Еко-дім',
    text: 'Засоби для прання, кухні й ванної без агресивної хімії. Зберіть набір на весь дім — і заощаджуйте до 20%.',
    category: 'dlya-domu',
    slots: 6,
    tiers: [
      [3, 10],
      [4, 15],
      [6, 20],
    ],
  },
  {
    slug: 'slim',
    title: 'Програма для схуднення',
    short: 'Схуднення',
    text: 'Знижка вже від 2 товарів: протеїновий коктейль замість вечері, клітковина й суперфуди — ваша програма на місяць.',
    products: [
      'Mix Protein Slim, протеїновий коктейль',
      'Mix Protein Control, протеїновий коктейль',
      'Chitosan+',
      'Norm, очищення кишківника',
      'Vegetable Norm, овочевий суперфуд',
      'Green Formula, суперфуд з водоростями',
      'Пророщені зерна в стіках',
      'Macrosorb, сорбент',
      'Germicid, для мікрофлори кишківника',
      'Шейкер Biotech Wave',
    ],
    // Two packs of the same shake for a month; the shaker in its colour
    repeat: 2,
    variants: true,
    slots: 4,
    tiers: [
      [2, 5],
      [3, 10],
      [4, 15],
    ],
  },
]

type Builder = { id?: string; slug?: string | null; [k: string]: unknown }

export async function seedBundles(payload: Payload, context: Record<string, unknown>): Promise<string> {
  const g = (await payload.findGlobal({ slug: 'bundles', depth: 0, overrideAccess: true })) as { builders?: Builder[] | null }
  const builders: Builder[] = [...(g.builders ?? [])]
  const added: string[] = []
  // Short names for the switch between builders (the admin's own stay)
  const SHORT: Record<string, string> = { detox: 'Детокс', ...Object.fromEntries(SEEDS.map((s) => [s.slug, s.short])) }
  let named = 0
  for (const b of builders)
    if (b.slug && SHORT[b.slug] && !b.short) {
      b.short = SHORT[b.slug]
      named++
    }
  // An older demo text of the slimming builder → the current one (the admin's own text stays)
  const OLD_SLIM = 'Протеїновий коктейль замість вечері, клітковина й суперфуди — складіть свою програму на місяць. Від 2 товарів уже зі знижкою.'
  for (const b of builders)
    if (b.slug === 'slim' && b.text === OLD_SLIM) {
      b.text = SEEDS.find((x) => x.slug === 'slim')!.text
      named++
    }
  // Builders made before repeats and variants existed get the demo's (only when never set)
  for (const b of builders) {
    const seed = SEEDS.find((x) => x.slug === b.slug)
    if (!seed?.repeat || b.repeat != null) continue
    b.repeat = seed.repeat
    b.variants = !!seed.variants
    const have = ((b.products as (number | { id: number })[] | null) ?? []).map((x) => (typeof x === 'object' ? x.id : x))
    for (const title of seed.products ?? []) {
      const { docs } = await payload.find({ collection: 'products', where: { title: { equals: title } }, limit: 1, depth: 0, overrideAccess: true })
      if (docs[0] && !have.includes(docs[0].id)) have.push(docs[0].id)
    }
    b.products = have
    named++
  }
  for (const s of SEEDS) {
    if (builders.some((b) => b.slug === s.slug)) continue
    let category: number | null = null
    if (s.category) {
      const { docs } = await payload.find({ collection: 'categories', where: { slug: { equals: s.category } }, limit: 1, depth: 0, overrideAccess: true })
      category = docs[0]?.id ?? null
    }
    const products: number[] = []
    for (const title of s.products ?? []) {
      const { docs } = await payload.find({ collection: 'products', where: { title: { equals: title } }, limit: 1, depth: 0, overrideAccess: true })
      if (docs[0]) products.push(docs[0].id)
    }
    if (!category && !products.length) continue
    builders.push({
      title: s.title,
      slug: s.slug,
      short: s.short,
      enabled: true,
      text: s.text,
      category,
      slots: s.slots,
      products,
      tiers: s.tiers.map(([count, percent]) => ({ count, percent })),
      repeat: s.repeat ?? null,
      variants: !!s.variants,
    })
    added.push(s.slug)
  }
  if (added.length || named) await payload.updateGlobal({ slug: 'bundles', data: { builders } as never, overrideAccess: true, context })

  // «Збери набір» → /bundle as its own header item after «Набори та програми» (a lone link in that dropdown looked
  // empty); an earlier demo put it inside that dropdown — taken out
  const h = (await payload.findGlobal({ slug: 'header', depth: 0, overrideAccess: true })) as {
    navItems?: { link?: { url?: string | null }; children?: { link?: { url?: string | null } }[] | null }[] | null
  }
  const nav = h.navItems ?? []
  let linked = false
  for (const n of nav)
    if ((n.children ?? []).some((c) => c.link?.url === '/bundle')) {
      n.children = (n.children ?? []).filter((c) => c.link?.url !== '/bundle')
      linked = true
    }
  const at = nav.findIndex((n) => n.link?.url === '/catalog/nabori-ta-programi')
  if (!nav.some((n) => n.link?.url === '/bundle')) {
    nav.splice(at >= 0 ? at + 1 : nav.length, 0, { link: { type: 'custom', url: '/bundle', label: 'Збери набір' }, autoChildren: false, menuStyle: 'list' } as never)
    linked = true
  }
  if (linked) await payload.updateGlobal({ slug: 'header', data: { navItems: nav } as never, overrideAccess: true, context })
  return `demo bundle builders added: ${added.join(', ') || 'none (all there)'}${linked ? '; header item /bundle set' : ''}`
}
