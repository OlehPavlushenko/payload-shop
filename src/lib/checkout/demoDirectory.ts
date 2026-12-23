// The carriers' directory of the public demo (lib/guest): it has no keys and no way to the internet, so the checkout's
// «Місто» and «Відділення» and the order's branch picker get these towns with made-up branches and prices. Used by
// lib/checkout/carriers.server and novaposhta.server (estimate); the demo's orders (scripts/demo-shop/history.mjs) carry
// ids of the same form. No imports.
const CITIES =
  'Київ,Дніпро,Харків,Одеса,Львів,Вінниця,Запоріжжя,Полтава,Івано-Франківськ,Житомир,Черкаси,Тернопіль,Луцьк,Рівне,Хмельницький,Чернівці,Ужгород,Суми,Чернігів,Миколаїв'.split(
    ',',
  )
const STREETS = [
  'вул. Соборна',
  'вул. Шевченка',
  'просп. Свободи',
  'вул. Садова',
  'вул. Лісова',
  'вул. Франка',
]
type Place = { id: string; name: string }

const has = (text: string, q: string) => text.toLowerCase().includes(q.trim().toLowerCase())

/** «ки» → Київ, by the start of the name. */
export const demoCities = (q: string): Place[] =>
  CITIES.filter((c) => c.toLowerCase().startsWith(q.trim().toLowerCase())).map((c) => ({
    id: `demo:${c}`,
    name: `м. ${c}`,
  }))

/** Twelve branches or postomats of a town, filtered by a number or a street. */
export function demoPoints(city: string, type: string, q: string): Place[] {
  if (!city.startsWith('demo:')) return []
  return Array.from({ length: 12 }, (_, i) => {
    const n = type === 'postomat' ? 2101 + i * 37 : i + 1
    const word = type === 'postomat' ? 'Поштомат' : 'Відділення'
    return {
      id: `${city}:${n}`,
      name: `${word} №${n}: ${STREETS[i % STREETS.length]}, ${4 + i * 7}`,
    }
  }).filter((p) => has(p.name, q))
}

/** «≈ 85 ₴» under a delivery method: whole hryvnias, like Nova Poshta's answer. */
export const demoEstimate = (q: { method: string; amountUAH: number; cod: boolean }) => ({
  cost: q.method === 'courier' ? 125 : q.method === 'postomat' ? 75 : 85,
  codFee: q.cod ? Math.round(20 + q.amountUAH * 0.02) : 0,
})
