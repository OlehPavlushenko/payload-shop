// Demo: the cart's «Вам також сподобається» list in CheckoutSettings «Рекомендації» — the five products the
// BioHarmony theme had as its cart upsell (Theme settings > Cart > Upsell products), in that order. Re-runnable
// (sets the list again); the other recommendation settings keep their values. Used by scripts/seed-demo.ts.
import type { Payload } from 'payload'

const CART_UPSELL = [
  'kolagen-active-morskyi-kolagen',
  'anti-age-code',
  'healthy-detox-box',
  'express-detox-box',
  'melanin-plus',
]

export async function seedDemoRecommendations(payload: Payload): Promise<string> {
  const { docs } = await payload.find({
    collection: 'products',
    where: { slug: { in: CART_UPSELL } },
    limit: 20,
    depth: 0,
    select: { slug: true },
  })
  const ids = CART_UPSELL.map((s) => docs.find((d) => d.slug === s)?.id).filter(
    (id): id is number => !!id,
  )
  const current = await payload.findGlobal({ slug: 'checkout-settings', depth: 0 })
  await payload.updateGlobal({
    slug: 'checkout-settings',
    data: { recommendations: { ...(current.recommendations ?? {}), cartUpsell: ids } },
    context: { disableRevalidate: true },
  })
  return `demo cart upsell: ${ids.length} products`
}
