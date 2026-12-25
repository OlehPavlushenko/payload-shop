// Carrier directories for the checkout (server only; ported from bioharmony/api/routes/delivery.js): cities and
// branches / postomats of Nova Poshta (API key NOVA_POSHTA_API_KEY stays on the server; it limits the request
// rate, so a refused call waits and tries again), Meest and Delivery (public lists). Ukrposhta has no open
// directory: the page asks for its city and branch index as text. Results are kept in memory (one load shared
// by visitors asking at once; a failed load is dropped). Uses fetch.
import { guestMode } from '@/lib/guest'
import { pluralUk } from '@/lib/plural'

import { demoCities, demoPoints } from './demoDirectory'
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
type NpAnswer<T> = { success: boolean; data: T[]; errors?: string[] }
/** A Nova Poshta API call; T is the shape of the rows this method answers with. */
export async function np<T = Record<string, unknown>>(
  modelName: string,
  calledMethod: string,
  methodProperties: object,
  tries = 4,
): Promise<T[]> {
  const apiKey = process.env.NOVA_POSHTA_API_KEY
  // Errors are worded for the manager (they reach the order panel's toast)
  if (!apiKey)
    throw new Error(
      'Нова Пошта не підключена: потрібен ключ API Нової Пошти — передайте його розробнику, він впише його на сервері.',
    )
  const d = (await fetch('https://api.novaposhta.ua/v2.0/json/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ apiKey, modelName, calledMethod, methodProperties }),
    cache: 'no-store',
  })
    .then((r) => r.json())
    .catch(() => {
      throw new Error('Нова Пошта зараз не відповідає. Спробуйте ще раз за хвилину.')
    })) as NpAnswer<T>
  if (d.success) return d.data
  const msg = d.errors?.join(', ') || 'Nova Poshta error'
  if (tries > 1 && /many requests/i.test(msg)) {
    await wait(1200 * (5 - tries))
    return np<T>(modelName, calledMethod, methodProperties, tries - 1)
  }
  throw new Error(`Нова Пошта відповіла: ${npHuman(msg)}`)
}

/** NP's common English errors in words a manager acts on (the original stays for anything unknown). */
function npHuman(msg: string): string {
  if (/(FirstName|LastName|MiddleName) has invalid characters/i.test(msg))
    return 'ім’я та прізвище отримувача мають бути українськими літерами — виправте їх у «Покупець і доставка» й натисніть «Зберегти»'
  if (/Phone.*invalid|invalid.*phone/i.test(msg))
    return 'телефон отримувача неправильний — перевірте його в «Покупець і доставка»'
  return msg
}

type NpSettlements = { Addresses?: { Warehouses: number; DeliveryCity: string; Present: string }[] }
type NpWarehouse = {
  Ref: string
  Description: string
  Number: string | number
  CategoryOfWarehouse?: string
  TypeOfWarehouse?: string
}

// A city typed in Latin letters («Kyiv», «Kiev», «lviv»): Nova Poshta's search refuses them. Big cities by their
// usual spellings (also the start of one: «kyi», «khar»), else a letter-by-letter Ukrainian transliteration.
const LATIN_CITIES: Record<string, string> = {
  kyiv: 'Київ',
  kiev: 'Київ',
  kiew: 'Київ',
  lviv: 'Львів',
  lvov: 'Львів',
  odesa: 'Одеса',
  odessa: 'Одеса',
  kharkiv: 'Харків',
  kharkov: 'Харків',
  dnipro: 'Дніпро',
  dnepr: 'Дніпро',
  zaporizhzhia: 'Запоріжжя',
  zaporozhye: 'Запоріжжя',
  vinnytsia: 'Вінниця',
  vinnitsa: 'Вінниця',
  poltava: 'Полтава',
  chernihiv: 'Чернігів',
  chernivtsi: 'Чернівці',
  cherkasy: 'Черкаси',
  sumy: 'Суми',
  zhytomyr: 'Житомир',
  rivne: 'Рівне',
  lutsk: 'Луцьк',
  ternopil: 'Тернопіль',
  uzhhorod: 'Ужгород',
  'ivano-frankivsk': 'Івано-Франківськ',
  khmelnytskyi: 'Хмельницький',
  kropyvnytskyi: 'Кропивницький',
  mykolaiv: 'Миколаїв',
  kherson: 'Херсон',
  bila: 'Біла Церква',
  irpin: 'Ірпінь',
  bucha: 'Буча',
  brovary: 'Бровари',
  boryspil: 'Бориспіль',
  kremenchuk: 'Кременчук',
  mukachevo: 'Мукачево',
}
const LATIN_PAIRS: [string, string][] = [
  ['shch', 'щ'],
  ['zh', 'ж'],
  ['kh', 'х'],
  ['ts', 'ц'],
  ['ch', 'ч'],
  ['sh', 'ш'],
  ['yu', 'ю'],
  ['ya', 'я'],
  ['ye', 'є'],
  ['yi', 'ї'],
  ['ia', 'я'],
  ['iu', 'ю'],
  ['ie', 'є'],
  ['a', 'а'],
  ['b', 'б'],
  ['v', 'в'],
  ['h', 'г'],
  ['g', 'г'],
  ['d', 'д'],
  ['e', 'е'],
  ['z', 'з'],
  ['y', 'и'],
  ['i', 'і'],
  ['j', 'й'],
  ['k', 'к'],
  ['l', 'л'],
  ['m', 'м'],
  ['n', 'н'],
  ['o', 'о'],
  ['p', 'п'],
  ['r', 'р'],
  ['s', 'с'],
  ['t', 'т'],
  ['u', 'у'],
  ['f', 'ф'],
  ['c', 'к'],
  ['w', 'в'],
  ['x', 'кс'],
  ['q', 'к'],
]
export function cyrillicCity(q: string): string {
  const s = q.trim().toLowerCase()
  if (!/[a-z]/.test(s)) return q.trim()
  if (LATIN_CITIES[s]) return LATIN_CITIES[s]
  if (s.length >= 3) {
    const hit = Object.keys(LATIN_CITIES).find((k) => k.startsWith(s))
    if (hit) return LATIN_CITIES[hit]
  }
  let out = ''
  for (let i = 0; i < s.length;) {
    const pair = LATIN_PAIRS.find(([lat]) => s.startsWith(lat, i))
    if (pair) {
      out += pair[1]
      i += pair[0].length
    } else {
      out += s[i]
      i++
    }
  }
  return out
}

async function npCities(typed: string): Promise<Place[]> {
  const q = cyrillicCity(typed)
  const data = await cached(`np:c:${norm(q)}`, 12 * HOUR, () =>
    np<NpSettlements>('Address', 'searchSettlements', { CityName: q, Limit: '20', Page: '1' }),
  ).catch((e: Error) => {
    // Nova Poshta answered but refused this text (odd characters): no cities, not «the directory is down»
    if (e.message.startsWith('Нова Пошта відповіла')) return [] as NpSettlements[]
    throw e
  })
  return (data[0]?.Addresses ?? [])
    .filter((a) => a.Warehouses > 0)
    .map((a) => ({ id: a.DeliveryCity, name: a.Present }))
}

// Postomat and branch types in Nova Poshta's directory (TypeOfWarehouseRef)
const NP_POSTOMAT = 'f9316480-5f2d-425d-bc2c-ac7cd29decf0'
const npPostomat = (w: NpWarehouse) =>
  w.CategoryOfWarehouse === 'Postomat' ||
  w.TypeOfWarehouse === NP_POSTOMAT ||
  /поштомат/i.test(w.Description)
// «Відділення №25 (до 30 кг на одне місце): вул. …» → «Відділення №25: вул. …» (the weight note only cut the address off)
const npName = (d: string) => d.replace(/\s*\(до\s+\d+\s*кг[^)]*\)/i, '').trim()
const npRows = (rows: NpWarehouse[], type: string) =>
  rows
    .filter((w) => (type === 'postomat' ? npPostomat(w) : !npPostomat(w)))
    .map((w) => ({ id: w.Ref, name: npName(w.Description) }))

// Every branch of the city, page by page (Kyiv has thousands of branches and postomats: ~10 s the first time)
const npCity = (city: string) =>
  cached(`np:w:${city}`, 6 * HOUR, async () => {
    const rows: NpWarehouse[] = []
    for (let page = 1; page <= 30; page++) {
      const part = await np<NpWarehouse>('Address', 'getWarehouses', {
        CityRef: city,
        Limit: '500',
        Page: String(page),
      })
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
        .filter((w) =>
          num
            ? String(w.Number).startsWith(num) || match(w.Description, q)
            : match(w.Description, q),
        )
        .sort(
          (a, b) =>
            (num ? Number(String(b.Number) === num) - Number(String(a.Number) === num) : 0) ||
            Number(a.Number) - Number(b.Number),
        ),
      type,
    )
  }
  // Not loaded yet: start the full load in the background and answer from Nova Poshta's own search now
  void npCity(city).then(
    () => npLoaded.add(city),
    () => {},
  )
  const rows = await cached(`np:q:${city}:${type}:${norm(text)}`, HOUR, () =>
    np<NpWarehouse>('Address', 'getWarehouses', {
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
type MeestBranch = {
  br_id: string | number
  city_id: string
  city: { ua: string }
  num_showcase: string
  type_public?: { ua?: string }
}
const meest = () =>
  cached('meest', 12 * HOUR, async () => {
    const r = await fetch('https://publicapi.meest.com/branches', { cache: 'no-store' })
    const d = (await r.json()) as { result?: MeestBranch[] }
    return (d.result ?? []).filter((b) => !/вантаж/i.test(b.type_public?.ua || ''))
  })

const points = (n: number) => pluralUk(n, ['пункт', 'пункти', 'пунктів'])

async function meestCities(q: string): Promise<Place[]> {
  // Same names for different places (the city Миколаїв and a village): count each one's points, the bigger first
  const seen = new Map<string, { id: string; name: string; count: number }>()
  for (const b of await meest()) {
    if (!match(b.city?.ua, q)) continue
    const c = seen.get(b.city_id) ?? { id: b.city_id, name: b.city.ua, count: 0 }
    c.count++
    seen.set(b.city_id, c)
  }
  const exact = (c: { name: string }) =>
    norm(c.name) === norm(q) ? 0 : norm(c.name).startsWith(norm(q)) ? 1 : 2
  return [...seen.values()]
    .sort((a, b) => exact(a) - exact(b) || b.count - a.count)
    .slice(0, 20)
    .map((c) => ({ id: c.id, name: c.name, hint: `${c.count} ${points(c.count)} Meest` }))
}

async function meestPoints(city: string, type: string, q: string): Promise<Place[]> {
  const locker = (b: MeestBranch) => /поштомат/i.test(b.type_public?.ua || '')
  return (await meest())
    .filter((b) => b.city_id === city)
    .filter((b) => (type === 'postomat' ? locker(b) : !locker(b)))
    .map((b) => ({
      id: String(b.br_id),
      name: `${b.type_public?.ua || 'Відділення'} №${b.num_showcase}`,
    }))
    .filter((b) => match(b.name, q))
    .sort((a, b) => a.name.localeCompare(b.name, 'uk', { numeric: true }))
}

// ── Delivery (delivery-auto.com) ──
type DaCity = { id: string | number; name: string; IsWarehouse: boolean }
type DaWarehouse = { id: string | number; name: string; address: string }
const da = <T>(p: string): Promise<T[]> =>
  fetch(`https://www.delivery-auto.com/api/v4/Public/${p}`, { cache: 'no-store' })
    .then((r) => r.json())
    .then((d: { data?: T[] }) => d.data ?? [])

async function daCities(q: string): Promise<Place[]> {
  const all = await cached('da:cities', 24 * HOUR, () =>
    da<DaCity>('GetAreasList?culture=uk-UA&fl_all=true'),
  )
  return all
    .filter((c) => c.IsWarehouse && match(c.name, q))
    .sort((a, b) => a.name.length - b.name.length)
    .slice(0, 20)
    .map((c) => ({ id: String(c.id), name: c.name }))
}

async function daPoints(city: string, q: string): Promise<Place[]> {
  const all = await cached(`da:w:${city}`, 6 * HOUR, () =>
    da<DaWarehouse>(`GetWarehousesList?CityId=${encodeURIComponent(city)}&culture=uk-UA`),
  )
  return all
    .map((w) => ({ id: String(w.id), name: `${w.name}, ${w.address}` }))
    .filter((w) => match(w.name, q))
}

/** Cities of a carrier that delivers there (2+ letters typed). */
/** The made-up directory: the guest demo, and a shop put online to show before it has its Nova Poshta key (nothing goes
 *  outside: OUTBOUND_OFF=1), so its visitors can still go through the whole checkout. */
const demoDirectory = (carrier: Carrier) =>
  guestMode() ||
  (carrier === 'np' && process.env.OUTBOUND_OFF === '1' && !process.env.NOVA_POSHTA_API_KEY)

export async function findCities(carrier: Carrier, q: string): Promise<Place[]> {
  if (q.trim().length < 2) return []
  if (demoDirectory(carrier)) return demoCities(q)
  if (carrier === 'np') return npCities(q.trim())
  if (carrier === 'meest') return meestCities(q.trim())
  if (carrier === 'delivery') return daCities(q.trim())
  return []
}

/** Branches (or postomats) of a city, filtered by what was typed; at most 60. */
export async function findPoints(
  carrier: Carrier,
  city: string,
  type: string,
  q: string,
): Promise<Place[]> {
  if (!city) return []
  if (demoDirectory(carrier)) return demoPoints(city, type, q)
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
