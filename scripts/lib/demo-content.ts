// Demo content for the «Ще ідеї» features (called from scripts/seed-demo.ts, re-runnable):
// - a «До / після» block on the «Денний крем Age Control» page: the manufacturer's texture photo vs its «result»
//   picture (labelled as the manufacturer's material, not a buyer's before / after);
// Each step replaces what it placed before. Payload Local API.
import type { Payload, RequestContext } from 'payload'

type Ctx = RequestContext

async function productByTitle(payload: Payload, title: string) {
  const { docs } = await payload.find({ collection: 'products', where: { title: { equals: title } }, limit: 1, depth: 0, overrideAccess: true, draft: true })
  return docs[0] ?? null
}

const mediaIdOf = (img: unknown) => (img && typeof img === 'object' ? (img as { id: number }).id : (img as number | null | undefined)) ?? null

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
  await payload.update({ collection: 'products', id: p.id, data: { layout } as never, overrideAccess: true, context: ctx })
  return `on «${p.title}»`
}
