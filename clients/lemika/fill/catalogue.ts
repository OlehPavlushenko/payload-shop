// Lemika's catalogue: the Weblium export (lib/migration readCatalogue) with short titles, one spelling of the box
// colours and the texts without the shipping lines that every page repeats → categories with their addresses, texts and
// photos → the import itself (lib/migration runImport: products, photos, variants, 301 from /shop/<address>) → filters,
// hand-picked pairs, the «Хіти продажів» collection and 301 from the old category pages. Re-runnable. Used by ./index.
import { readFileSync } from 'node:fs'
import { sql } from '@payloadcms/db-sqlite'
import type { Payload } from 'payload'

import { sqliteOf } from '@/lib/db/sqlite.server'
import { addRedirect } from '@/lib/migration/existing.server'
import { runImport } from '@/lib/migration/import.server'
import { readCatalogue } from '@/lib/migration/read.server'

import { HITS, PRODUCTS, TOGETHER } from './products'

export const CATEGORIES = {
  kitchen: {
    title: 'Для дитячої кухні',
    slug: 'dytiacha-kukhnia',
    old: ['/shop/cat/3d-igrashky-dlya-dytyachoyi-kuhni'],
    photo: 'ovochi-na-hryadtsi-3d-igrashka',
    description: 'Іграшкові продукти, посуд і техніка, які розбираються й «готуються».',
    seo: 'Іграшкова їжа для дитячої кухні — купити 3D-продукти',
    seoText:
      '## Іграшкова їжа, з якою справді готують\nКукурудза розкручується, яйце розкривається й ховає жовток, морква «росте» на грядці, а з пляшечок висипаються намистини замість олії та кетчупу. Дитина не просто тримає іграшку, а діє: відкриває, складає, накриває на стіл.\n\n## Як зібрати свою кухню\nПочніть з пасти або бургера, додайте соус і посуд, а далі поповнюйте кухню по одній іграшці: усі продукти Lemika пасують між собою за розміром і стилем. Коли хочеться одразу всього, гляньте «Готові набори».\n\n## З чого зроблено\nДрукуємо на 3D-принтері з PLA — пластику на рослинній основі. Мити у прохолодній воді або протирати вологою серветкою, без окропу й посудомийки.',
  },
  sets: {
    title: 'Готові набори',
    slug: 'hotovi-nabory',
    old: ['/shop/cat/3d-igrashky-dlya-ditey'],
    photo: 'nabir-igrashkovyh-produktiv-dlya-dytyachoyi-kuhni',
    description:
      'Кілька іграшок в одному подарунку: паста, овочі, соуси й посуд, які вже дібрані одне до одного.',
    seo: 'Набори іграшкових продуктів для дитячої кухні',
    seoText:
      '## Подарунок, з яким можна гратися одразу\nУ наборі є все для сюжету: що готувати, у чому подавати й чим приправити. Колір коробки з пастою обираєте самі, щоб пасував до дитячої кухні.\n\n## Який набір обрати\nДля початку вистачить «Маленького кухаря» чи «Маленького шефа». «Моя перша кухня» й «Кухня з грядкою» — найбільші: у них є ще й овочі, які можна «садити» та «збирати».\n\nХочете свій склад? Складіть його самі в розділі «Збери набір»: що більше іграшок, то більша знижка.',
  },
  sorters: {
    title: 'Сортери та розвивальні',
    slug: 'sortery',
    old: ['/shop/cat/igrashka-sorter-formy-ta-kolory'],
    photo: 'sorter-kolorovi-hvyntyky',
    description:
      'Гвинтики, фігури й кульки: добираємо кольори та форми, закручуємо, складаємо й спостерігаємо.',
    seo: 'Іграшки-сортери: форми, кольори, дрібна моторика',
    seoText:
      '## Ігри, які тренують пальчики\nСортери Lemika треба закручувати, нанизувати й добирати за кольором та формою. Так дитина розвиває дрібну моторику, увагу й логіку — без екранів.\n\n## На що зважати\nУ сортерах є дрібні деталі, тому вони для дітей від 3 років і для гри поруч із дорослими.',
  },
  fun: {
    title: 'Антистрес і декор',
    slug: 'antystres-dekor',
    old: ['/shop/cat/dekor-ta-personazhi'],
    photo: 'kliker-yalynka-z-kotykom',
    description:
      'Клікери, рухомі іграшки для рук, адвент-календар і нічник — дрібниці, що тішать і дітей, і дорослих.',
    seo: 'Іграшки-антистрес, клікери й декор, надруковані на 3D-принтері',
    seoText:
      '## Клацати, крутити, розтягувати\nМакарони-клікери, морозиво-спіраль, авокадо з рухомою кісточкою — маленькі іграшки, які добре лежать у руці й допомагають переключитися.\n\n## До свят\nАдвент-календар «Камін Санти» має 24 віконця для сюрпризів, а клікер-ялинку можна повісити на справжню ялинку.',
  },
} as const

/** The pasta box of each colour: the product whose first photo shows it. */
const BOX_PHOTO: Record<string, string> = {
  Синя: 'pasta-rotini-synia-dlya-dytyachoyi-kuhni',
  Червона: 'pasta-rotini-oranzheva-dlya-dytyachoyi-kuhni',
  Рожева: 'dytiachyi-ihrovyi-nabir-pasta-rotini-3d-miatnyi',
  'Темно-оливкова': 'dytiachyi-ihrovyi-nabir-pasta-rotini-3d-olivkovo-zelenyi',
  Персикова: 'dytiachyi-nabir-pasta-rotini-3d',
  Сіра: 'pasta-rotini-rozheva-dlya-dytyachoyi-kuhni',
}
const others = (own: string, more: string[] = []) => ({
  own,
  n: 0,
  colours: ['Синя', 'Червона', 'Рожева', 'Темно-оливкова', 'Персикова', ...more].filter(
    (c) => c !== own,
  ),
})
/** The sets with a choice of the box: the colour on their first photo, and the colours to show with BOX_PHOTO. */
const SET_BOXES: Record<string, { own: string; n: number; colours: string[] }> = {
  'nabir-snidanok': others('Персикова'),
  'moya-persha-kuhnya': others('Синя'),
  'igrashkovi-produkty-dlya-dityachoyi-kuhni': others('Червона'),
  'nabir-igrashkovyh-produktiv-dlya-dytyachoyi-kuhni': others('Синя'),
  'velykyi-nabir-produktiv-dlia-dytiachoi-kukhni': others('Рожева'),
  '3d-yizha-dlya-dytyachoyi-kuhni-1': {
    own: 'Синя',
    n: 0,
    colours: ['Сіра', 'Червона', 'Темно-оливкова'],
  },
  '3d-yizha-dlya-dytyachoyi-kuhni': others('Персикова'),
}

/** The old shop had 029 on three products: one keeps it, the other two take the next free numbers. */
const NEW_SKU: Record<string, string> = {
  'nabir-igrashkovyh-produktiv-dlya-dytyachoyi-kuhni': '055',
  'nabir-snidanok': '056',
}

const SPELLING: Record<string, string> = {
  синій: 'Синя',
  червоний: 'Червона',
  рожевий: 'Рожева',
  сірий: 'Сіра',
  персик: 'Персикова',
  'темно-оливковий': 'Темно-оливкова',
  'темно оливковий': 'Темно-оливкова',
}
const colour = (option: string, value: string) =>
  option.startsWith('Колір ') ? (SPELLING[value.toLowerCase()] ?? value) : value

// Shipping, payment and price lines: the buy box and the delivery page say it, and it changes in one place there
const REPEATED =
  /достав(ка|ляємо)|відправ(ка|ляємо)|(укр|нов\S+ )пошт|оплата|післяплат|держав\S+ (дитяч|виплат)|\d+ ?грн|купит[иь] зараз/iu
const cleanText = (html?: string | null) =>
  (html ?? '')
    .replace(/<(p|li)>(.*?)<\/\1>/gs, (all, _t, inner: string) => (REPEATED.test(inner) ? '' : all))
    .replace(/<ul><\/ul>/g, '')
    .replace(/<h3>[^<]*<\/h3>(?=<h3>|$)/g, '')

const idBySlug = async (payload: Payload, collection: 'products' | 'categories', slug: string) =>
  (
    await payload.find({
      collection,
      where: { slug: { equals: slug } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
      select: { slug: true },
    })
  ).docs[0]?.id ?? null

export async function fillCatalogue(payload: Payload, file: string) {
  const context = { disableRevalidate: true }
  const cat = await readCatalogue(readFileSync(file), file)
  if (cat.kind !== 'weblium') throw new Error(`Expected a Weblium export, got ${cat.kind}`)

  const catId = {} as Record<keyof typeof CATEGORIES | 'hits', number>
  const upsertCategory = async (slug: string, data: Record<string, unknown>) => {
    const was = await idBySlug(payload, 'categories', slug)
    const common = { collection: 'categories', overrideAccess: true, context } as const
    const doc = was
      ? await payload.update({ ...common, id: was, data: data as never })
      : await payload.create({ ...common, data: { ...data, slug } as never })
    return doc.id as number
  }
  let order = 0
  for (const [key, c] of Object.entries(CATEGORIES)) {
    catId[key as keyof typeof CATEGORIES] = await upsertCategory(c.slug, {
      title: c.title,
      kind: 'category',
      sortOrder: ++order,
      description: c.description,
      seoText: c.seoText,
      meta: { title: c.seo, description: c.description },
    })
    for (const from of c.old) await addRedirect(payload, from, { url: `/catalog/${c.slug}` })
  }

  for (const p of cat.products) {
    const row = PRODUCTS[p.slug ?? '']
    if (!row) throw new Error(`No row in ./products for ${p.slug}`)
    const whole = p.description?.replace(/<[^>]+>/g, ' ') ?? ''
    const age = whole.match(/вік[^.\d]{0,20}(\d)\s*(?:\+|рок)/iu)?.[1]
    if (age && !p.params.some((x) => /вік/i.test(x.name)))
      p.params.push({ name: 'Рекомендований вік', value: `від ${age} років` })
    for (const x of p.params) {
      if (/вік/i.test(x.name)) x.value = x.value.replace(/^(\d)\+$/, 'від $1 років')
      x.value = x.value.charAt(0).toUpperCase() + x.value.slice(1)
    }
    p.title = row.title
    p.sku = NEW_SKU[p.slug ?? ''] ?? p.sku
    p.description = cleanText(p.description)
    p.categoryPath = [CATEGORIES[row.category].title]
    if (p.seo) {
      const t = (row.seo?.title ?? p.seo.title ?? row.title)
        .replace(/\s*\|\s*Lemika$/i, '')
        .replace(/\s+3d$/i, '')
        .replace(/ {2,}/g, ' ')
      p.seo = { title: t, description: row.seo?.description ?? p.seo.description }
    }
    for (const [i, o] of p.options.entries()) {
      p.variants.forEach((v) => (v.values[i] = colour(o.name, v.values[i])))
      o.values = o.values.map((v) => colour(o.name, v))
      if (o.name.startsWith('Колір коробки')) o.name = 'Колір коробки'
    }
  }

  const done = await runImport(payload, cat, { publish: true, redirects: true }, (s) => {
    if (s.done && s.done % 10 === 0) console.log(`${s.stage}: ${s.done}/${s.total}`)
  })
  console.log(
    `created ${done.created}, updated ${done.updated}, failed ${done.failed}, photos ${done.photos}, redirects ${done.redirects}`,
  )
  if (done.errors.length) throw new Error(done.errors.join('\n'))

  const { docs } = await payload.find({
    collection: 'products',
    pagination: false,
    depth: 0,
    overrideAccess: true,
    select: { slug: true, gallery: true, categories: true, variantTypes: true },
  })
  const bySlug = new Map(docs.map((d) => [d.slug as string, d]))
  const id = (slug: string) => {
    const d = bySlug.get(slug)
    if (!d) throw new Error(`No product ${slug}`)
    return d.id
  }
  const photoOf = (slug: string, n = 0) => {
    const image = bySlug.get(slug)?.gallery?.[n]?.image
    return typeof image === 'number' ? image : null
  }

  catId.hits = await upsertCategory('hity-prodazhiv', {
    title: 'Хіти продажів',
    kind: 'collection',
    description: 'Іграшки, які діти обирають для гри знову і знову.',
    meta: {
      title: 'Хіти продажів: 3D-іграшки, які обирають найчастіше',
      description:
        'Найпопулярніші іграшки Lemika для дитячої кухні: бургер, овочі на грядці, паста, сортер.',
    },
    productOrder: HITS.map(id),
    image: photoOf('3d-burger-konstruktor'),
  })
  for (const [key, c] of Object.entries(CATEGORIES))
    await upsertCategory(c.slug, {
      image: photoOf(c.photo),
      complements: [key === 'kitchen' ? catId.sets : catId.kitchen],
    })

  for (const [slug, row] of Object.entries(PRODUCTS)) {
    await payload.update({
      collection: 'products',
      id: id(slug),
      overrideAccess: true,
      context,
      data: {
        form: row.form,
        purpose: row.purpose,
        features: row.features ?? [],
        categories: [catId[row.category], ...(HITS.includes(slug) ? [catId.hits] : [])],
        boughtTogether: (TOGETHER[slug] ?? []).map(id),
      } as never,
    })
  }
  // The export lists the newest products first: the import made them in that order, so turn the dates round
  const newest = cat.products.length
  const db = sqliteOf(payload)
  for (const [i, p] of cat.products.entries()) {
    const at = new Date(Date.UTC(2026, 11, 1) + (newest - i) * 3_600_000).toISOString()
    await db?.run(sql`UPDATE products SET created_at = ${at} WHERE slug = ${p.slug}`)
  }
  // The real blue of the printed boxes is brighter than the one guessed from the word
  await payload.update({
    collection: 'variantOptions',
    where: { label: { equals: 'Синя' } },
    overrideAccess: true,
    context,
    data: { swatch: '#2a6be0' } as never,
  })
  // The sets have one photo of the pasta box; the other colours are shown by the photos of the same box sold alone
  const { docs: options } = await payload.find({
    collection: 'variantOptions',
    pagination: false,
    depth: 0,
    overrideAccess: true,
  })
  for (const [slug, { own, n, colours }] of Object.entries(SET_BOXES)) {
    // «Синя» is an option of the box and of the plate: only this product's own types count
    const types = bySlug.get(slug)?.variantTypes as number[]
    const optionId = (label: string) =>
      options.find((o) => o.label === label && types.includes(o.variantType as number))?.id
    const gallery = (bySlug.get(slug)?.gallery ?? []).filter((g, i) => i === n || !g.variantOption)
    gallery[n] = { ...gallery[n], variantOption: optionId(own) }
    for (const colour of colours)
      gallery.push({ image: photoOf(BOX_PHOTO[colour])!, variantOption: optionId(colour) })
    await payload.update({
      collection: 'products',
      id: id(slug),
      overrideAccess: true,
      context,
      // The field checks the option against the product's variant types, so they go along
      data: { gallery, enableVariants: true, variantTypes: types },
    })
  }
  return { catId, id, photoOf }
}
export type Filled = Awaited<ReturnType<typeof fillCatalogue>>
