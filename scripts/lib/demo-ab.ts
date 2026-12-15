// Demo A/B test (pnpm demo:ab, tests/smoke/prepare): on the home page the first product list («хіти») is copied right
// under the hero slider / stories / trust bar (before the category tiles); the original is marked «Лише A», the copy
// «Лише B», and the experiment «Хіти перед категоріями» is created as a draft (started in the admin). Re-runnable: an
// existing demo test is reused, its copy is not added twice. Returns the test (null when the home page doesn't fit).
// Uses the Payload Local API.
import type { Payload } from 'payload'

export const DEMO_AB_TITLE = 'Хіти перед категоріями'
const TITLE = DEMO_AB_TITLE

const strip = (v: unknown): unknown =>
  Array.isArray(v)
    ? v.map(strip)
    : v && typeof v === 'object'
      ? Object.fromEntries(
          Object.entries(v as Record<string, unknown>)
            .filter(([k]) => k !== 'id')
            .map(([k, x]) => [k, strip(x)]),
        )
      : v

export async function ensureDemoAb(
  payload: Payload,
  ctx: Record<string, unknown> = { disableRevalidate: true },
) {
  const { docs } = await payload.find({
    collection: 'pages',
    where: { slug: { equals: 'home' } },
    depth: 0,
    limit: 1,
    draft: false,
    overrideAccess: true,
  })
  const home = docs[0]
  if (!home) return null
  const layout = [...(home.layout ?? [])]
  const existing = (
    await payload.find({
      collection: 'ab-tests',
      where: { title: { equals: TITLE } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
  ).docs[0]
  let sections = (existing?.sections ?? null) as Record<string, 'a' | 'b'> | null
  const has = (id?: string | null) => !!id && layout.some((b) => b.id === id)
  if (!sections || !Object.keys(sections).every(has)) {
    const at = layout.findIndex((b) => b.blockType === 'productList')
    if (at < 0) return null
    const original = layout[at]
    // Right under the flush top blocks (hero slider, trust bar, stories)
    let to = 0
    while (
      to < layout.length &&
      ['heroSlider', 'trustBar', 'stories'].includes(layout[to].blockType)
    )
      to++
    if (to >= at) return null
    layout.splice(to, 0, strip(original) as (typeof layout)[number])
    const saved = await payload.update({
      collection: 'pages',
      id: home.id,
      data: { layout },
      draft: false,
      overrideAccess: true,
      context: ctx,
    })
    const copy = saved.layout?.[to]
    const orig = saved.layout?.[at + 1]
    if (!copy?.id || !orig?.id) throw new Error('Block ids missing after save')
    sections = { [orig.id]: 'a', [copy.id]: 'b' }
  }
  const data = {
    title: TITLE,
    hypothesis:
      'Якщо показати хіти перед плитками категорій, то більше відвідувачів додадуть товар у кошик, бо побачать конкретні товари з цінами одразу, а не ще один крок вибору.',
    kind: 'sections' as const,
    goal: 'cart' as const,
    split: 50,
    page: home.id,
    sections,
  }
  const t = existing
    ? await payload.update({
        collection: 'ab-tests',
        id: existing.id,
        data,
        overrideAccess: true,
        context: ctx,
      })
    : await payload.create({
        collection: 'ab-tests',
        data: { ...data, status: 'draft' },
        overrideAccess: true,
        context: ctx,
      })
  return t
}
