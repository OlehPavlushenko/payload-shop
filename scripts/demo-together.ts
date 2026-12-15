// Demo data for «Часто купують разом» (re-runnable, fills only what is empty): the set discount 10% (CheckoutSettings
// «Комплект "Часто купують разом"»), categories' «Доповнюють» (protein shakes ↔ collagen, face ↔ body care, laundry →
// bathroom / kitchen…), the protein shakes' own pair (collagen + the shaker), and each product's «Вистачає на» counted
// from its pack («405 г / 15 порцій», «30 капсул», «25 циклів») and its dose in «Як приймати» («по 1 капсулі 2 рази на
// день») — a product whose dose isn't clear stays empty for the owner. Then drops the storefront caches.
// Run: pnpm demo:together
import config from '@payload-config'
import { getPayload } from 'payload'

const payload = await getPayload({ config })
const context = {
  disableRevalidate: true,
  changeSource: { kind: 'import', note: 'Демо «Купують разом»' },
}
const idOf = (v: unknown) => (v && typeof v === 'object' ? (v as { id: number }).id : (v as number))

// 1. The discount
const settings = (await payload.findGlobal({ slug: 'checkout-settings', depth: 0 })) as {
  together?: { percent?: number | null } | null
}
if (settings.together?.percent == null) {
  await payload.updateGlobal({
    slug: 'checkout-settings',
    data: { together: { percent: 10 } } as never,
    context,
  })
  console.log('set discount: 10%')
}

// 2. Complementing categories, by title
const cats = await payload.find({
  collection: 'categories',
  pagination: false,
  depth: 0,
  select: { title: true, complements: true },
})
const byTitle = new Map(cats.docs.map((c) => [c.title, c]))
const PAIRS: Record<string, string[]> = {
  'Протеїнові коктейлі': ['Колаген та Anti-Age', 'Суперфуди'],
  'Колаген та Anti-Age': ['Протеїнові коктейлі', 'Догляд за обличчям'],
  Суперфуди: ['Протеїнові коктейлі', 'Детокс і очищення'],
  Фітокомплекси: ['Детокс і очищення'],
  'Детокс і очищення': ['Фітокомплекси', 'Суперфуди'],
  'Догляд за обличчям': ['Догляд за тілом', 'Колаген та Anti-Age'],
  'Догляд за тілом': ['Догляд за обличчям'],
  'Прання та плями': ['Ванна та прибирання', 'Для кухні'],
  'Для кухні': ['Ванна та прибирання'],
  'Ванна та прибирання': ['Для кухні', 'Прання та плями'],
}
for (const [title, others] of Object.entries(PAIRS)) {
  const c = byTitle.get(title)
  if (!c || (c.complements ?? []).length) continue
  const ids = others.map((t) => byTitle.get(t)?.id).filter((x): x is number => !!x)
  await payload.update({
    collection: 'categories',
    id: c.id,
    data: { complements: ids } as never,
    context,
  })
  console.log(`${title} → ${others.join(', ')}`)
}

// 3. Products: the shakes' own pair and «Вистачає на»
const plural = (n: number, [one, few, many]: [string, string, string]) =>
  n % 10 === 1 && n % 100 !== 11
    ? one
    : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)
      ? few
      : many
const days = (n: number) => `${n} ${plural(n, ['день', 'дні', 'днів'])}`

function supplyOf(volume: string, usage: string, title: string): string | null {
  const cycles = volume.match(/(\d+)\s*цикл/i)
  if (cycles)
    return /посудомий/i.test(title)
      ? `${cycles[1]} циклів миття`
      : `${cycles[1]} ${plural(Number(cycles[1]), ['прання', 'прання', 'прань'])}`
  // An adult dose: «по 1 капсулі 2 рази на день»
  const caps = volume.match(/(\d+)\s*капсул/i)
  if (caps) {
    const dose = usage.match(/по\s+(\d+)\s*капсул\S*\s+(\d+)\s*раз/i)
    return dose ? days(Math.floor(Number(caps[1]) / (Number(dose[1]) * Number(dose[2])))) : null
  }
  const portions = volume.match(/(\d+)\s*(порці|саше|стік|шт)/i)
  if (portions) {
    const times = usage.match(/(\d+)\s*раз\S*\s+на\s+день/i)
    return days(Math.floor(Number(portions[1]) / (times ? Number(times[1]) : 1)))
  }
  return null
}

const products = await payload.find({
  collection: 'products',
  where: { _status: { equals: 'published' } },
  pagination: false,
  depth: 0,
  select: { title: true, landing: true, boughtTogether: true, categories: true },
})
const shaker = products.docs.find((p) => /шейкер/i.test(p.title))
const collagen = products.docs.find((p) => /collagen active/i.test(p.title))
const shakesCat = byTitle.get('Протеїнові коктейлі')?.id
let filled = 0
for (const p of products.docs) {
  const data: Record<string, unknown> = {}
  const usage = (p.landing?.usage ?? []).map((u) => u.text ?? '').join(' / ')
  const supply = p.landing?.supply ? null : supplyOf(p.landing?.volume ?? '', usage, p.title)
  if (supply) data.landing = { ...p.landing, supply }
  const isShake = shakesCat && (p.categories ?? []).map(idOf).includes(shakesCat)
  if (isShake && !(p.boughtTogether ?? []).length && collagen && shaker)
    data.boughtTogether = [collagen.id, shaker.id]
  if (!Object.keys(data).length) continue
  await payload.update({ collection: 'products', id: p.id, data: data as never, context })
  console.log(
    `${p.title}: ${supply ? `вистачає на ${supply}` : ''}${data.boughtTogether ? ' + пара колаген і шейкер' : ''}`,
  )
  filled++
}
console.log(`products changed: ${filled}`)

const serverUrl = process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000'
await fetch(`${serverUrl}/next/revalidate`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'x-revalidate-secret': process.env.PAYLOAD_SECRET ?? '',
  },
  body: JSON.stringify({ paths: ['/'] }),
}).catch(() => {})
process.exit(0)
