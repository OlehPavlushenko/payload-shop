// Demo discounts for showing the discounts engine (docs/DISCOUNTS.md), called by scripts/seed-demo.ts; re-runnable
// (each is found by its code / internal name and rewritten):
// - automatic −10% on the brand Green Max (eco household) until the coming Sunday (the product badge shows «до неділі»);
//   it used to be Biox, but Biox is toothpastes too and two offers on the same goods looked messy: the old
//   AUTO-BIOX10 is removed;
// - automatic 2+1 on toothpastes (category «Здоров’я зубів»): the cheapest of every three is free;
// - (free shipping is the shop's own threshold in «Оформлення й доставка», not a discount);
// - automatic gift from 1500 ₴: the Biotech Wave shaker, black 500 ml (a variant in stock), as a 1 ₴ line;
// - the code KRASA15: −15% on the «Краса» section except «Колаген та Anti-Age» and goods on sale.
// Categories and products are looked up by slug, so it works after a fresh import. Payload Local API.
import type { Payload } from 'payload'

/** The end of the coming Sunday in Kyiv (a Sunday today → next week's), as an ISO date. */
function comingSundayEnd(now = new Date()) {
  const kyiv = new Date(now.toLocaleString('en-US', { timeZone: 'Europe/Kyiv' }))
  const days = (7 - kyiv.getDay()) % 7 || 7
  const end = new Date(now.getTime() + days * 86400000)
  // 21:00 UTC = 23:00 Kyiv in winter, midnight in summer: the end of Sunday either way
  end.setUTCHours(21, 0, 0, 0)
  return end.toISOString()
}

export async function seedDemoDiscounts(payload: Payload) {
  const catId = async (slug: string) =>
    (
      await payload.find({
        collection: 'categories',
        where: { slug: { equals: slug } },
        limit: 1,
        depth: 0,
        overrideAccess: true,
      })
    ).docs[0]?.id
  const productId = async (slug: string) =>
    (
      await payload.find({
        collection: 'products',
        where: { slug: { equals: slug } },
        limit: 1,
        depth: 0,
        overrideAccess: true,
        draft: false,
      })
    ).docs[0]?.id

  const greenMax = await catId('green-max')
  const teeth = await catId('zdorov-ya-zubiv')
  const krasa = await catId('krasa')
  const collagen = await catId('kolagen-anti-age')
  const shaker = await productId('sheiker-biotech-wave')
  const shakerVariant = shaker
    ? (
        await payload.find({
          collection: 'variants',
          where: { and: [{ product: { equals: shaker } }, { inventory: { greater_than: 5 } }] },
          sort: 'id',
          limit: 1,
          depth: 0,
          overrideAccess: true,
        })
      ).docs[0]?.id
    : undefined

  const base = { active: true, combinesWith: { product: true, order: true, shipping: true } }
  const list: Record<string, unknown>[] = [
    ...(greenMax
      ? [
          {
            ...base,
            code: 'AUTO-GREENMAX10',
            title: '−10% на Green Max',
            trigger: 'automatic',
            appliesTo: 'categories',
            categories: [greenMax],
            type: 'percentage',
            percent: 10,
            endsAt: comingSundayEnd(),
          },
        ]
      : []),
    ...(teeth
      ? [
          {
            ...base,
            code: 'AUTO-PASTE-2PLUS1',
            title: '2+1 на зубні пасти',
            trigger: 'automatic',
            appliesTo: 'categories',
            categories: [teeth],
            type: 'bxgy',
            buyQty: 2,
            getQty: 1,
            getPercent: 100,
            maxUses: 0,
          },
        ]
      : []),
    // «Курс закінчується» reminders make one-off codes from it (CheckoutSettings.reorder.discountCode)
    {
      ...base,
      code: 'REPEAT',
      title: 'Знижка на повторне замовлення',
      trigger: 'code',
      appliesTo: 'order',
      type: 'percentage',
      percent: 5,
    },
    // «Відгук після отримання»: a published review with a photo earns a one-off code from it (CheckoutSettings.reviewAsk)
    {
      ...base,
      code: 'PHOTO',
      title: '−10% за відгук із фото',
      trigger: 'code',
      appliesTo: 'order',
      type: 'percentage',
      percent: 10,
    },
    // No «free shipping from …» discount here: the shop's own threshold (Оформлення й доставка) is the one place for it
    ...(shaker
      ? [
          {
            ...base,
            code: 'AUTO-GIFT-SHAKER',
            title: 'Шейкер у подарунок',
            trigger: 'automatic',
            appliesTo: 'order',
            type: 'gift',
            giftProduct: [shaker],
            giftVariant: shakerVariant ? [shakerVariant] : [],
            minSubtotal: 150000,
          },
        ]
      : []),
    ...(krasa
      ? [
          {
            ...base,
            code: 'KRASA15',
            title: '−15% на «Красу»',
            trigger: 'code',
            appliesTo: 'categories',
            categories: [krasa],
            excludeCategories: collagen ? [collagen] : [],
            skipSaleItems: true,
            type: 'percentage',
            percent: 15,
          },
        ]
      : []),
  ]

  await payload.delete({
    collection: 'discounts',
    where: { code: { equals: 'AUTO-BIOX10' } },
    overrideAccess: true,
  })
  let n = 0
  for (const data of list) {
    const { docs } = await payload.find({
      collection: 'discounts',
      where: { code: { equals: data.code as string } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
    if (docs[0])
      await payload.update({
        collection: 'discounts',
        id: docs[0].id,
        data: data as never,
        overrideAccess: true,
      })
    else
      await payload.create({ collection: 'discounts', data: data as never, overrideAccess: true })
    n++
  }
  return `demo discounts: ${n} (Green Max −10%, 2+1 на пасти, доставка від 2000 ₴, подарунок від 1500 ₴, KRASA15)`
}
