// Lemika's catalogue tidied up (the user, 2026-12-26): the six «Паста Rotini» that differed only by the colour of the box
// become one product with a colour choice, each colour with its own photo, SKU and stock. The blue one («Хіт») is kept
// and gets a neutral name and address; the other five stay as drafts and their addresses lead to the same colour
// of the new product (301). «Кольорові макарони з тарілкою» are one toy, not a set: they move to «Для дитячої кухні».
// Run again — nothing changes. Before ./discounts (the builders take the pasta with its colours). Run by ./index, or
// alone: ./runPasta.ts. Uses collections/Products/variantsEndpoint saveVariantMatrix, the Payload Local API.
import type { Payload } from 'payload'

import { saveVariantMatrix } from '@/collections/Products/variantsEndpoint'

/** The new product's address. */
export const PASTA = 'pasta-rotini-dlya-dytyachoyi-kuhni'
/** The pasta before the merge: this one becomes PASTA. */
export const PASTA_WAS = 'pasta-rotini-synia-dlya-dytyachoyi-kuhni'
const TITLE = 'Паста Rotini з тарілкою й виделкою'
const BOX = 'Колір коробки'
/** The old products by the colour of the box, in the order of the choice. */
const COLOURS: [string, string][] = [
  ['Синя', PASTA_WAS],
  ['Червона', 'pasta-rotini-oranzheva-dlya-dytyachoyi-kuhni'],
  ['Рожева', 'dytiachyi-ihrovyi-nabir-pasta-rotini-3d-miatnyi'],
  ['Темно-оливкова', 'dytiachyi-ihrovyi-nabir-pasta-rotini-3d-olivkovo-zelenyi'],
  ['Персикова', 'dytiachyi-nabir-pasta-rotini-3d'],
  ['Сіра', 'pasta-rotini-rozheva-dlya-dytyachoyi-kuhni'],
]
const context = { disableRevalidate: true, skipHooks: true }

/** Before the catalogue is filled again (./index): the import and the settings find the pasta by its old address. */
export async function oldPastaAddress(payload: Payload) {
  await payload.update({
    collection: 'products',
    where: { slug: { equals: PASTA } },
    overrideAccess: true,
    context,
    data: { slug: PASTA_WAS },
  })
}

export async function mergePasta(payload: Payload) {
  const find = async (slugs: string[]) =>
    (
      await payload.find({
        collection: 'products',
        where: { slug: { in: slugs } },
        limit: 1,
        depth: 0,
        overrideAccess: true,
      })
    ).docs[0]
  const main = await find([PASTA, PASTA_WAS])
  if (!main) throw new Error('no pasta')
  const olds = await Promise.all(
    COLOURS.map(async ([colour, slug]) => {
      const p = slug === PASTA_WAS ? main : await find([slug])
      if (!p) throw new Error(`no pasta ${slug}`)
      return { colour, slug, p }
    }),
  )
  const colourOf = async () => {
    const { docs } = await payload.find({
      collection: 'variants',
      where: { product: { equals: main.id } },
      pagination: false,
      depth: 1,
      overrideAccess: true,
    })
    return new Map(
      docs.flatMap((v) => {
        const o = v.options?.[0]
        return o && typeof o === 'object' ? [[o.label, v] as const] : []
      }),
    )
  }
  if ((await colourOf()).size < COLOURS.length) {
    const rows = olds.map(({ colour, p }) => ({
      values: [colour],
      price: p.priceInUAH ?? 0,
      compareAt: null,
      inventory: p.inventory ?? 0,
      sku: p.sku ?? '',
      active: true,
    }))
    // Two things in the shop may not have one SKU: the products give theirs away first
    for (const { p } of olds)
      await payload.update({
        collection: 'products',
        id: p.id,
        overrideAccess: true,
        context,
        // The variants are named after the product, so it gets its new name before them
        data: { sku: null, ...(p.id === main.id ? { title: TITLE } : {}) },
      })
    await saveVariantMatrix(
      payload,
      main.id,
      [{ name: BOX, values: COLOURS.map(([c]) => c) }],
      rows,
    )
  }
  const variants = await colourOf()
  const { docs: options } = await payload.find({
    collection: 'variantOptions',
    where: { 'variantType.label': { equals: BOX } },
    pagination: false,
    depth: 0,
    overrideAccess: true,
  })
  const types = (await payload.findByID({
    collection: 'products',
    id: main.id,
    depth: 0,
    overrideAccess: true,
  }))!.variantTypes
  // One photo of each box, the kept product's first (its other photos would follow)
  const seen = new Set<number>()
  const gallery = olds.flatMap(({ colour, p }) => {
    const image = p.gallery?.[0]?.image
    const mine = (p.id === main.id && p.gallery?.find((g) => optionOf(g) === idOf(colour))) || null
    const id = mine ? mine.image : image
    if (typeof id !== 'number' || seen.has(id)) return []
    seen.add(id)
    return [{ image: id, variantOption: idOf(colour) }]
  })
  function idOf(colour: string) {
    return options.find((o) => o.label === colour)?.id
  }
  function optionOf(g: { variantOption?: unknown }) {
    return typeof g.variantOption === 'number' ? g.variantOption : undefined
  }
  await payload.update({
    collection: 'products',
    id: main.id,
    overrideAccess: true,
    context,
    data: {
      title: TITLE,
      slug: PASTA,
      gallery,
      enableVariants: true,
      variantTypes: types,
      meta: {
        ...main.meta,
        title: 'Паста Rotini: іграшкові макарони для дитячої кухні',
        description:
          'Іграшкова паста Rotini для дитячої кухні: макарони, тарілка, виделка й коробка. 6 кольорів коробки на вибір. Друкуємо з PLA-пластику.',
      },
    } as never,
  })

  for (const { colour, slug, p } of olds) {
    if (p.id !== main.id && p._status !== 'draft')
      await payload.update({
        collection: 'products',
        id: p.id,
        overrideAccess: true,
        context,
        data: { _status: 'draft' },
      })
    const url = `/products/${PASTA}?variant=${variants.get(colour)?.id}`
    // The address in this shop and the one of the old site
    for (const from of [`/products/${slug}`, `/shop/${slug}`]) {
      const { docs } = await payload.find({
        collection: 'redirects',
        where: { from: { equals: from } },
        limit: 1,
        depth: 0,
        overrideAccess: true,
      })
      const data = { from, type: '301' as const, to: { type: 'custom' as const, url } }
      if (docs[0])
        await payload.update({
          collection: 'redirects',
          id: docs[0].id,
          overrideAccess: true,
          context,
          data,
        })
      else await payload.create({ collection: 'redirects', overrideAccess: true, context, data })
    }
  }

  const categoryId = async (slug: string) =>
    (
      await payload.find({
        collection: 'categories',
        where: { slug: { equals: slug } },
        limit: 1,
        depth: 0,
        overrideAccess: true,
      })
    ).docs[0]?.id
  const [kitchen, sets] = [await categoryId('dytiacha-kukhnia'), await categoryId('hotovi-nabory')]
  const makarony = await find(['kolorovi-makarony'])
  if (!makarony || !kitchen || !sets) throw new Error('no makarony or its categories')
  const cats = (makarony.categories ?? []).map((c) => (typeof c === 'object' ? c.id : c))
  if (cats.includes(sets))
    await payload.update({
      collection: 'products',
      id: makarony.id,
      overrideAccess: true,
      context,
      data: { categories: [kitchen, ...cats.filter((c) => c !== sets && c !== kitchen)] },
    })
}
