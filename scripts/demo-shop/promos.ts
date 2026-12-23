// The demo shop's promotions, all switched on (`pnpm demo:shop fill`, called by ./prepare; `--plain` leaves the source
// shop's own): sale prices, 2+1, the second item −50%, a gift from a sum, a brand's discount, codes, «Більше —
// вигідніше», sets, «Купують разом», subscriptions, bonuses, payment in parts, the wheel with money prizes, every app.
// Only for the made-up copy: a real shop's discounts are its owner's (CHOICE doesn't allow them). Payload Local API.
import type { Payload } from 'payload'

const DAY = 86_400_000
/** Percent off on sale: the price goes down, the official one becomes the old price. */
const SALE = 20

export async function promos(payload: Payload, context: Record<string, unknown>) {
  const opt = { overrideAccess: true, context } as const
  const { docs: rules } = await payload.find({
    collection: 'discounts',
    pagination: false,
    depth: 0,
    overrideAccess: true,
  })
  const idOf = (code: string) => rules.find((d) => d.code === code)?.id
  const on = async (code: string, data: Record<string, unknown> = {}) => {
    const id = idOf(code)
    if (!id) return console.warn(`[demo] no discount ${code}`)
    await payload.update({
      collection: 'discounts',
      id,
      data: { active: true, ...data } as never,
      ...opt,
    })
  }
  const month = new Date(Date.now() + 30 * DAY).toISOString()
  await on('AUTO-PASTE-2PLUS1')
  await on('AUTO-GIFT-SHAKER')
  await on('AUTO-GREENMAX10', { endsAt: month })
  for (const c of [
    'KRASA15',
    'PRIVIT10',
    'QUIZ10',
    'SPIN5',
    'SPIN10',
    'SPIN15',
    'SPINGIFT',
    'SPINSHIP',
  ])
    await on(c)

  const { docs: cats } = await payload.find({
    collection: 'categories',
    pagination: false,
    depth: 0,
    overrideAccess: true,
    select: { slug: true },
  })
  const cat = (slug: string) => cats.find((c) => c.slug === slug)?.id
  const body = cat('dohliad-tila')
  if (body && !idOf('AUTO-BODY-SECOND50'))
    await payload.create({
      collection: 'discounts',
      data: {
        code: 'AUTO-BODY-SECOND50',
        title: 'Другий засіб для тіла −50%',
        trigger: 'automatic',
        appliesTo: 'categories',
        categories: [body],
        type: 'nthItem',
        percent: 50,
        nth: 2,
        active: true,
        combinesWith: { product: true, order: true, shipping: true },
      } as never,
      ...opt,
    })

  // Sale prices on single products (a product with variants keeps its prices in them)
  const { docs: goods } = await payload.find({
    collection: 'products',
    where: {
      title: {
        in: [
          'Денний крем Algae Mix',
          'Нічний крем Algae Mix',
          'Green Formula, суперфуд з водоростями',
          'Хлорофіл, краплі',
          'Melanin+',
          'Immune Formula',
          'Mix Protein Control, протеїновий коктейль',
        ],
      },
    },
    pagination: false,
    depth: 0,
    overrideAccess: true,
    select: { priceInUAH: true },
  })
  for (const p of goods) {
    const price = p.priceInUAH ?? 0
    if (!price) continue
    await payload.update({
      collection: 'products',
      id: p.id,
      data: {
        compareAtPriceInUAH: price,
        priceInUAH: Math.round((price * (100 - SALE)) / 100 / 100) * 100,
      } as never,
      ...opt,
    })
  }

  const cs = await payload.findGlobal({ slug: 'checkout-settings', depth: 0, overrideAccess: true })
  await payload.updateGlobal({
    slug: 'checkout-settings',
    data: {
      volumeDefault: { ...cs.volumeDefault, enabled: true },
      together: { ...cs.together, percent: 10 },
      subscriptions: { ...cs.subscriptions, percent: 10 },
      bonuses: { ...cs.bonuses, enabled: true, percent: 5, maxShare: 30 },
      installments: { ...cs.installments, enabled: true },
    } as never,
    ...opt,
  })

  const bundles = await payload.findGlobal({ slug: 'bundles', depth: 0, overrideAccess: true })
  await payload.updateGlobal({
    slug: 'bundles',
    data: {
      builders: (bundles.builders ?? []).map((b) => ({
        ...b,
        tiers: [
          { count: 3, percent: 5 },
          { count: 4, percent: 10 },
          ...((b.slots ?? 0) > 4 ? [{ count: 5, percent: 15 }] : []),
        ],
      })),
    } as never,
    ...opt,
  })

  // The wheel: every other sector wins
  const PRIZES = [
    ['−10%', 'SPIN10'],
    ['Доставка 0 ₴', 'SPINSHIP'],
    ['−5%', 'SPIN5'],
    ['−100 ₴', 'SPINGIFT'],
    ['−15%', 'SPIN15'],
  ]
  const promo = await payload.findGlobal({ slug: 'promo', depth: 0, overrideAccess: true })
  await payload.updateGlobal({
    slug: 'promo',
    data: {
      wheel: {
        ...promo.wheel,
        enabled: true,
        // The visitor looks around first; the gift button is there all the time
        triggers: { ...promo.wheel?.triggers, delay: 40, scroll: 0, exitIntent: false },
        heading: 'Крутіть колесо — виграйте знижку до 15%',
        segments: (promo.wheel?.segments ?? []).map((s, i) => {
          const prize = i % 2 ? PRIZES[((i - 1) / 2) % PRIZES.length] : null
          return prize
            ? {
                ...s,
                label: prize[0],
                code: prize[1],
                empty: false,
                color: i % 4 === 1 ? '#2f5a2a' : '#6a9a5f',
                textColor: '#ffffff',
              }
            : { ...s, empty: true, color: '#f6f2e9', textColor: '#8b8a7c' }
        }),
      },
    } as never,
    ...opt,
  })

  const apps = await payload.findGlobal({ slug: 'shop-apps', depth: 0, overrideAccess: true })
  await payload.updateGlobal({
    slug: 'shop-apps',
    data: {
      enabled: {
        ...(apps.enabled as Record<string, boolean> | null),
        ...Object.fromEntries(
          'quiz chat feeds merchant bundles reviews recovery subscriptions popups abTests bonuses giftCards volume installments'
            .split(' ')
            .map((k) => [k, true]),
        ),
      },
    } as never,
    ...opt,
  })
  console.log(`[demo] promotions on: ${goods.length} products on sale −${SALE}%`)
}
