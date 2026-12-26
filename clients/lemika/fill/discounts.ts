// Lemika's discounts as the owner asked on 2026-12-26: a ready set counts as the toys inside it («Кухня» builder: 3 → −3%,
// 5 → −5%, 7 → −8%, each set by itself, single toys fill one of them; the user, same day: may grow later), all discounts together at most 15%, gift packaging from 1 500 ₴, free delivery
// from 4 000 ₴; the wheel mostly says «Спробуй ще» (the wheel and bonuses stay: the user, same day). Touches only these fields, so it is safe
// on the online shop too. Run by ./index after the settings, or alone: ./runDiscounts.ts. Uses sharp, the Payload Local API.
import type { Payload } from 'payload'
import sharp from 'sharp'

import { PASTA } from './pasta'

/** Toys in each ready set (its price is exactly their sum). «Чарівне зілля» is one toy with its own old price. */
const PIECES: Record<string, number> = {
  'nabir-snidanok': 5,
  'moya-persha-kuhnya': 6,
  'moya-persha-pasta': 4,
  'igrashkovi-produkty-dlya-dityachoyi-kuhni': 5,
  'nabir-igrashkovyh-produktiv-dlya-dytyachoyi-kuhni': 6,
  'velykyi-nabir-produktiv-dlia-dytiachoi-kukhni': 5,
  'dytiachyi-nabir-3d-yizhi-malenkyi-kukhar-olyvkovyi': 4,
  '3d-yizha-dlya-dytyachoyi-kuhni-1': 4,
  '3d-yizha-dlya-dytyachoyi-kuhni': 4,
}
/** A set's discount by the number of things in it. Sorters and antistress toys stop at 5: there are only nine. */
const TIERS: Record<number, number> = { 3: 3, 5: 5, 7: 8 }
/** Smaller things (a chicken leg 100 ₴, the clicker 70 ₴) don't count: they would lift the discount on dear toys. */
const COUNT_FROM = 150
const NO_LEG = 'kuryacha-nizhka-3d-igrashka'
/** The theme «Вечеря»: kitchen toys that are in neither the garden nor the café. */
const DINNER = [
  PASTA,
  'varenyky-ta-pelmeni',
  '3d-ihrashka-steik-lososia',
  '3d-ihrashka-sardynky-v-banochtsi',
  'olivkova-oliia-3d-igrashka',
  'igrashkovyi-mayonez',
  '3d-yaitse-dlia-dytiachoi-kukhni',
  'igrashkova-skovoridka',
  'igrashkovyi-pomidor-3d-dlia-dytiachoi-kukhni',
]
/** An old price never cuts more than this (two toys had −37% and −22% on the old site): the old price stays, the price goes up. */
const MAX_CUT = 15
const WRAP = 'podarunkove-pakuvannia'
const context = { disableRevalidate: true, skipHooks: true }

/** A drawn gift box in the shop's colours, until there is a photo of the real packaging. */
const box = () =>
  sharp(
    Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1200" viewBox="0 0 1200 1200">
  <rect width="1200" height="1200" fill="#eaf1ff"/>
  <circle cx="190" cy="230" r="210" fill="#ffe7a3"/><circle cx="1050" cy="330" r="170" fill="#ffd3e2"/>
  <ellipse cx="600" cy="985" rx="380" ry="46" fill="#2a3b66" opacity=".12"/>
  <rect x="270" y="520" width="660" height="450" rx="34" fill="#d9a873"/>
  <rect x="270" y="520" width="660" height="70" fill="#b98753" opacity=".45"/>
  <rect x="230" y="420" width="740" height="140" rx="30" fill="#e6bb8b"/>
  <rect x="545" y="420" width="110" height="550" fill="#c72c66"/>
  <path d="M600 420C520 250 330 220 318 318c-10 86 150 110 282 102z" fill="#c72c66"/>
  <path d="M600 420c80-170 270-200 282-102 10 86-150 110-282 102z" fill="#c72c66"/>
  <path d="M560 400C500 310 400 285 392 330c-6 40 80 66 168 70zM640 400c60-90 160-115 168-70 6 40-80 66-168 70z" fill="#9c1d4d"/>
  <rect x="548" y="350" width="104" height="96" rx="26" fill="#e0457f"/>
  <path d="M408 800c-46-34-78-62-78-98 0-28 20-46 43-46 15 0 28 8 35 21 7-13 20-21 35-21 23 0 43 18 43 46 0 36-32 64-78 98z" fill="#fff" opacity=".9"/>
</svg>`),
  )
    .webp({ quality: 88 })
    .toBuffer()

export async function fillDiscounts(payload: Payload) {
  const one = async (collection: 'products' | 'media' | 'discounts', where: object) =>
    (
      await payload.find({
        collection,
        where: where as never,
        limit: 1,
        depth: 0,
        overrideAccess: true,
      })
    ).docs[0]?.id as number | undefined

  for (const [slug, setPieces] of Object.entries(PIECES)) {
    const id = await one('products', { slug: { equals: slug } })
    if (!id) throw new Error(`no set ${slug}`)
    await payload.update({
      collection: 'products',
      id,
      overrideAccess: true,
      context,
      data: { setPieces },
    })
  }

  const { docs: cut } = await payload.find({
    collection: 'products',
    where: { compareAtPriceInUAH: { greater_than: 0 } },
    pagination: false,
    depth: 0,
    overrideAccess: true,
    select: { priceInUAH: true, compareAtPriceInUAH: true },
  })
  for (const p of cut) {
    const least = Math.round(((p.compareAtPriceInUAH ?? 0) * (100 - MAX_CUT)) / 10000) * 100
    if ((p.priceInUAH ?? 0) < least)
      await payload.update({
        collection: 'products',
        id: p.id,
        overrideAccess: true,
        context,
        data: { priceInUAH: least },
      })
  }

  const about = {
    subtitle:
      'Коробка зі стрічкою для іграшок Lemika. До замовлень від 1 500 ₴ додаємо в подарунок.',
  }
  // The packaging: an ordinary product (sold for smaller orders too), given free from 1 500 ₴
  let wrap = await one('products', { slug: { equals: WRAP } })
  if (!wrap) {
    const name = 'lemika-gift-box.webp'
    let image = await one('media', { filename: { equals: name } })
    if (!image) {
      const data = await box()
      const doc = await payload.create({
        collection: 'media',
        overrideAccess: true,
        context,
        data: { alt: 'Подарункова коробка зі стрічкою' },
        file: { data, name, mimetype: 'image/webp', size: data.length },
      })
      image = doc.id
    }
    const doc = await payload.create({
      collection: 'products',
      overrideAccess: true,
      context,
      data: {
        title: 'Подарункове пакування',
        slug: WRAP,
        _status: 'published',
        priceInUAHEnabled: true,
        priceInUAH: 5000,
        inventory: 1000,
        gallery: [{ image }],
        meta: {
          title: 'Подарункове пакування',
          description: 'Коробка зі стрічкою для іграшок Lemika. Від 1 500 ₴ — безкоштовно.',
        },
      } as never,
    })
    wrap = doc.id as number
  }
  // Not a toy: an old date keeps it out of «Новинки»
  await payload.update({
    collection: 'products',
    id: wrap,
    overrideAccess: true,
    context,
    data: { landing: about, createdAt: '2020-01-01T00:00:00.000Z' } as never,
  })
  const title = 'Пакування в подарунок від 1 500 ₴'
  if (!(await one('discounts', { title: { equals: title } })))
    await payload.create({
      collection: 'discounts',
      overrideAccess: true,
      context,
      data: {
        title,
        code: 'PAKUVANNIA',
        template: 'gift',
        type: 'gift',
        trigger: 'automatic',
        appliesTo: 'all',
        active: true,
        eligibility: 'all',
        minSubtotal: 150000,
        giftProduct: [wrap],
        combinesWith: { product: true, order: true, shipping: true },
      } as never,
    })

  const settings = await payload.findGlobal({
    slug: 'checkout-settings',
    depth: 0,
    overrideAccess: true,
  })
  await payload.updateGlobal({
    slug: 'checkout-settings',
    overrideAccess: true,
    context,
    data: { ...settings, maxDiscountPercent: 15, freeShippingFrom: 4000 } as never,
  })
  const bundles = await payload.findGlobal({ slug: 'bundles', depth: 0, overrideAccess: true })
  const leg = await one('products', { slug: { equals: NO_LEG } })
  const dinner: number[] = []
  for (const slug of DINNER) {
    const id = await one('products', { slug: { equals: slug } })
    if (id) dinner.push(id)
  }
  const tiers = (upTo: number) =>
    Object.entries(TIERS)
      .filter(([count]) => +count <= upTo)
      .map(([count, percent]) => ({ count: +count, percent }))
  const idOf = (p: number | { id: number }) => (typeof p === 'object' ? p.id : p)
  const old = bundles.builders ?? []
  const own = old.filter((b) => b.slug !== 'dinner')
  const sortersAt = own.findIndex((b) => b.slug === 'sorters')
  // Kitchen themes first, the sorters last
  own.splice(sortersAt < 0 ? own.length : sortersAt, 0, {
    ...old.find((b) => b.slug === 'dinner'),
    title: 'Приготуй вечерю',
    slug: 'dinner',
    enabled: true,
    short: 'Вечеря',
    text: 'Паста, вареники, риба та яєчня: накрити стіл і покликати всіх вечеряти.',
    slots: 5,
    products: dinner,
  } as (typeof own)[number])
  await payload.updateGlobal({
    slug: 'bundles',
    overrideAccess: true,
    context,
    data: {
      ...bundles,
      countFrom: COUNT_FROM,
      builders: own.map((b) => ({
        ...b,
        // Kitchen toys and sorters count apart; the garden, the café and the dinner are kitchen toys
        countCart: b.slug === 'kitchen' || b.slug === 'sorters',
        // Sorters and antistress toys together: only 5 are sorters
        ...(b.slug === 'sorters'
          ? { short: 'Сортери й антистрес', slots: 5, variants: false }
          : {}),
        // The pasta comes in six colours of the box: chosen in the set
        ...(b.slug === 'kitchen' || b.slug === 'dinner' ? { variants: true } : {}),
        presets: (b.presets ?? []).map((p) => ({
          ...p,
          products: (p.products ?? []).map(idOf).filter((id) => id !== leg),
        })),
        tiers: tiers(b.slug === 'kitchen' ? 7 : 5),
      })),
    } as never,
  })
  // About one spin in five wins; a miss may be tried again in a week (app/(app)/next/spin RETRY_DAYS)
  const promo = await payload.findGlobal({ slug: 'promo', depth: 0, overrideAccess: true })
  const chance: Record<string, number> = { LEVA5: 14, LEVA10: 2, LEVA100: 4 }
  await payload.updateGlobal({
    slug: 'promo',
    overrideAccess: true,
    context,
    data: {
      ...promo,
      wheel: {
        ...promo.wheel,
        missText: 'Цього разу без призу. Спробуйте ще раз за\u00a0тиждень!',
        segments: (promo.wheel?.segments ?? []).map((s) =>
          s.empty
            ? { ...s, label: 'Спробуй ще', weight: 27 }
            : { ...s, weight: chance[s.code ?? ''] ?? s.weight },
        ),
      },
    } as never,
  })
  const header = await payload.findGlobal({ slug: 'header', depth: 0, overrideAccess: true })
  await payload.updateGlobal({
    slug: 'header',
    overrideAccess: true,
    context,
    data: {
      ...header,
      announcements: (header.announcements ?? []).map((a) => ({
        ...a,
        text: a.text?.replace(/заощадь до \*\*1[15]%\*\*/, 'заощадь до **8%**'),
      })),
    } as never,
  })
  // The rules in words on «Акції»
  const { docs } = await payload.find({
    collection: 'pages',
    where: { slug: { equals: 'aktsiyi' } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const page = docs[0]
  if (page)
    await payload.update({
      collection: 'pages',
      id: page.id,
      overrideAccess: true,
      context,
      data: {
        meta: {
          ...page.meta,
          description: page.meta?.description?.replace(/до 1[15]%/, 'до 8%'),
        },
        layout: page.layout.map((b) =>
          b.blockType !== 'faq'
            ? b
            : {
                ...b,
                questions: (b.questions ?? []).map((q) =>
                  /знижку на свій набір/.test(q.question ?? '') ? { ...q, answer: RULES } : q,
                ),
              },
        ),
      } as never,
    })
}
/** The rule in words: «Акції» and the assistant (./assistant). */
export const RULES =
  'Іграшки для дитячої кухні: 3 — знижка 3%, 5 — 5%, 7 — 8%. Сортери й антистреси рахуються окремо: 3 — 3%, 5 — 5%. Кожен набір має свою знижку за кількістю іграшок у ньому, а іграшки, додані поштучно, доповнюють один із наборів: набір із 5 і ще 2 — це вже 7, знижка 8%. Дрібні іграшки до 150 ₴, декор і пакування до кількості не рахуються. Усі знижки разом — до 15%. Від 1 500 ₴ додаємо подарункове пакування, від 4 000 ₴ доставляємо безкоштовно.'
