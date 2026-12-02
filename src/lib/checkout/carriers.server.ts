// Carrier directories for the checkout (server only; ported from bioharmony/api/routes/delivery.js): cities and
// branches / postomats of Nova Poshta (API key NOVA_POSHTA_API_KEY stays on the server; it limits the request
// rate, so a refused call waits and tries again), Meest and Delivery (public lists). Ukrposhta has no open
// directory: the page asks for its city and branch index as text. Results are kept in memory (one load shared
// by visitors asking at once; a failed load is dropped). Uses fetch.
import type { Carrier } from './options'

export type Place = { id: string; name: string; hint?: string }

const norm = (s: unknown) =>
  String(s ?? '')
    .toLowerCase()
    .replace(/[’'`ʼ]/g, '')
    .trim()
const match = (text: unknown, q: string) => !q || norm(text).includes(norm(q))
const HOUR = 3600_000
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

const cache = new Map<string, { at: number; value: Promise<unknown> }>()
function cached<T>(key: string, ttl: number, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < ttl) return hit.value as Promise<T>
  const value = load().catch((e) => {
    cache.delete(key)
    throw e
  })
  cache.set(key, { at: Date.now(), value })
  return value
}

// ── Nova Poshta ──
type NpAnswer = { success: boolean; data: any[]; errors?: string[] }
export async function np(modelName: string, calledMethod: string, methodProperties: object, tries = 4): Promise<any[]> {
  const apiKey = process.env.NOVA_POSHTA_API_KEY
  if (!apiKey) throw new Error('NOVA_POSHTA_API_KEY is not set')
  const r = await fetch('https://api.novaposhta.ua/v2.0/json/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ apiKey, modelName, calledMethod, methodProperties }),
    cache: 'no-store',
  })
  const d = (await r.json()) as NpAnswer
  if (d.success) return d.data
  const msg = d.errors?.join(', ') || 'Nova Poshta error'
  if (tries > 1 && /many requests/i.test(msg)) {
    await wait(1200 * (5 - tries))
    return np(modelName, calledMethod, methodProperties, tries - 1)
  }
  throw new Error(msg)
}

async function npCities(q: string): Promise<Place[]> {
  const data = await cached(`np:c:${norm(q)}`, 12 * HOUR, () =>
    np('Address', 'searchSettlements', { CityName: q, Limit: '20', Page: '1' }),
  )
  return (data[0]?.Addresses ?? [])
    .filter((a: any) => a.Warehouses > 0)
    .map((a: any) => ({ id: a.DeliveryCity, name: a.Present }))
}

// Postomat and branch types in Nova Poshta's directory (TypeOfWarehouseRef)
const NP_POSTOMAT = 'f9316480-5f2d-425d-bc2c-ac7cd29decf0'
const npPostomat = (w: any) => w.CategoryOfWarehouse === 'Postomat' || w.TypeOfWarehouse === NP_POSTOMAT || /поштомат/i.test(w.Description)
const npRows = (rows: any[], type: string) =>
  rows.filter((w) => (type === 'postomat' ? npPostomat(w) : !npPostomat(w))).map((w) => ({ id: w.Ref, name: w.Description }))

// Every branch of the city, page by page (Kyiv has thousands of branches and postomats: ~10 s the first time)
const npCity = (city: string) =>
  cached(`np:w:${city}`, 6 * HOUR, async () => {
    const rows: any[] = []
    for (let page = 1; page <= 30; page++) {
      const part = await np('Address', 'getWarehouses', { CityRef: city, Limit: '500', Page: String(page) })
      rows.push(...part)
      if (part.length < 500) break
      await wait(350)
    }
    return rows
  })
const npLoaded = new Set<string>()

async function npPoints(city: string, type: string, q: string): Promise<Place[]> {
  if (!/^[0-9a-f-]{36}$/.test(city)) return []
  const text = q.trim()
  const num = /^\d+$/.test(text) ? text : ''
  if (npLoaded.has(city)) {
    // A number typed («12») finds that branch first
    const all = await npCity(city)
    return npRows(
      all
        .filter((w) => (num ? String(w.Number).startsWith(num) || match(w.Description, q) : match(w.Description, q)))
        .sort((a, b) => (num ? Number(String(b.Number) === num) - Number(String(a.Number) === num) : 0) || Number(a.Number) - Number(b.Number)),
      type,
    )
  }
  // Not loaded yet: start the full load in the background and answer from Nova Poshta's own search now
  void npCity(city).then(() => npLoaded.add(city), () => {})
  const rows = await cached(`np:q:${city}:${type}:${norm(text)}`, HOUR, () =>
    np('Address', 'getWarehouses', {
      CityRef: city,
      Limit: '60',
      Page: '1',
      ...(type === 'postomat' ? { TypeOfWarehouseRef: NP_POSTOMAT } : {}),
      ...(num ? { WarehouseId: num } : text ? { FindByString: text } : {}),
    }),
  )
  return npRows(rows, type)
}

// ── Meest: one public list of every branch ──
const meest = () =>
  cached('meest', 12 * HOUR, async () => {
    const r = await fetch('https://publicapi.meest.com/branches', { cache: 'no-store' })
    const d = (await r.json()) as { result?: any[] }
    return (d.result ?? []).filter((b) => !/вантаж/i.test(b.type_public?.ua || ''))
  })

const points = (n: number) =>
  n % 10 === 1 && n % 100 !== 11 ? 'пункт' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'пункти' : 'пунктів'

async function meestCities(q: string): Promise<Place[]> {
  // Same names for different places (the city Миколаїв and a village): count each one's points, the bigger first
  const seen = new Map<string, { id: string; name: string; count: number }>()
  for (const b of await meest()) {
    if (!match(b.city?.ua, q)) continue
    const c = seen.get(b.city_id) ?? { id: b.city_id, name: b.city.ua, count: 0 }
    c.count++
    seen.set(b.city_id, c)
  }
  const exact = (c: { name: string }) => (norm(c.name) === norm(q) ? 0 : norm(c.name).startsWith(norm(q)) ? 1 : 2)
  return [...seen.values()]
    .sort((a, b) => exact(a) - exact(b) || b.count - a.count)
    .slice(0, 20)
    .map((c) => ({ id: c.id, name: c.name, hint: `${c.count} ${points(c.count)} Meest` }))
}

async function meestPoints(city: string, type: string, q: string): Promise<Place[]> {
  const locker = (b: any) => /поштомат/i.test(b.type_public?.ua || '')
  return (await meest())
    .filter((b) => b.city_id === city)
    .filter((b) => (type === 'postomat' ? locker(b) : !locker(b)))
    .map((b) => ({ id: String(b.br_id), name: `${b.type_public?.ua || 'Відділення'} №${b.num_showcase}` }))
    .filter((b) => match(b.name, q))
    .sort((a, b) => a.name.localeCompare(b.name, 'uk', { numeric: true }))
}

// ── Delivery (delivery-auto.com) ──
const da = (p: string) =>
  fetch(`https://www.delivery-auto.com/api/v4/Public/${p}`, { cache: 'no-store' })
    .then((r) => r.json())
    .then((d: { data?: any[] }) => d.data ?? [])

async function daCities(q: string): Promise<Place[]> {
  const all = await cached('da:cities', 24 * HOUR, () => da('GetAreasList?culture=uk-UA&fl_all=true'))
  return all
    .filter((c) => c.IsWarehouse && match(c.name, q))
    .sort((a, b) => a.name.length - b.name.length)
    .slice(0, 20)
    .map((c) => ({ id: String(c.id), name: c.name }))
}

async function daPoints(city: string, q: string): Promise<Place[]> {
  const all = await cached(`da:w:${city}`, 6 * HOUR, () =>
    da(`GetWarehousesList?CityId=${encodeURIComponent(city)}&culture=uk-UA`),
  )
  return all.map((w) => ({ id: String(w.id), name: `${w.name}, ${w.address}` })).filter((w) => match(w.name, q))
}

/** Cities of a carrier that delivers there (2+ letters typed). */
export async function findCities(carrier: Carrier, q: string): Promise<Place[]> {
  if (q.trim().length < 2) return []
  if (carrier === 'np') return npCities(q.trim())
  if (carrier === 'meest') return meestCities(q.trim())
  if (carrier === 'delivery') return daCities(q.trim())
  return []
}

/** Branches (or postomats) of a city, filtered by what was typed; at most 60. */
export async function findPoints(carrier: Carrier, city: string, type: string, q: string): Promise<Place[]> {
  if (!city) return []
  const list =
    carrier === 'np'
      ? await npPoints(city, type, q)
      : carrier === 'meest'
        ? await meestPoints(city, type, q)
        : carrier === 'delivery'
          ? await daPoints(city, q)
          : []
  return list.slice(0, 60)
}
