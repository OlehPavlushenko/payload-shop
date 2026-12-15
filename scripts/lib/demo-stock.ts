// Demo stock states, so the storefront shows every case: two products out of stock («Немає в наявності», the
// «Повідомити в Telegram, коли зʼявиться» offer, greyed in the catalogue) and one with 3 left («Залишилось 3»).
// Used by scripts/seed-demo.ts (applies them) and scripts/clean-test-data.ts (keeps them when resetting test stock).
// Payload Local API.
import type { Payload, RequestContext } from 'payload'

export const DEMO_STOCK: Record<string, number> = {
  'nichnyi-krem-age-control': 0,
  'khlorofil-krapli': 0,
  'omega-complex-plus-omega-3-6-9': 3,
}

export async function applyDemoStock(payload: Payload, context: RequestContext) {
  let n = 0
  for (const [slug, inventory] of Object.entries(DEMO_STOCK)) {
    const { docs } = await payload.find({
      collection: 'products',
      where: { slug: { equals: slug } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
      select: { inventory: true },
    })
    const p = docs[0]
    if (!p || p.inventory === inventory) continue
    await payload.update({
      collection: 'products',
      id: p.id,
      data: { inventory },
      overrideAccess: true,
      context,
    })
    n++
  }
  return n
}
