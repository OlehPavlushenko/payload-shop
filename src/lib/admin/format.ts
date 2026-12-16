// Formatting shared by the admin's views and endpoints (Dashboard, Orders list and panel, Customers, Recovery,
// Analytics, chats, discounts' stats): hryvnias from kopecks — whole in numbers and tiles, exact in tables and
// orders — dates («10 груд.») and times in Kyiv time, a city without «м.» / «с.» / «смт», the first value of a search param.
// The sign follows a no-break space, so a sum never wraps. Order stage and payment labels with their badge tones live in lib/checkout/options. Plain TypeScript (KYIV_TZ from lib/dates).
import { KYIV_TZ } from '@/lib/dates'

/** Whole hryvnias, for numbers and tiles: «12 480 ₴». */
export const uahWhole = (kop?: number | null) =>
  `${Math.round((kop ?? 0) / 100).toLocaleString('uk-UA')} ₴`

/** Exact hryvnias, for tables and orders: «1 262,55 ₴», «549,10 ₴», «549 ₴» (kopecks only when there are some). */
export const uahExact = (kop?: number | null) =>
  `${((kop ?? 0) / 100).toLocaleString('uk-UA', { minimumFractionDigits: (kop ?? 0) % 100 ? 2 : 0, maximumFractionDigits: 2 })} ₴`

/** «5 груд., 14:32» in Kyiv time; long: «5 грудня, 14:32». */
export const kyivTime = (iso?: string | null, month: 'short' | 'long' = 'short') =>
  iso
    ? new Date(iso).toLocaleString('uk-UA', {
        timeZone: KYIV_TZ,
        day: 'numeric',
        month,
        hour: '2-digit',
        minute: '2-digit',
      })
    : ''

/** «10 груд.» (short) / «10 грудня» (long) in Kyiv time, from an ISO time or a Kyiv day key «2026-12-10». */
export const kyivDate = (iso?: string | null, month: 'short' | 'long' = 'short') => {
  if (!iso) return ''
  // A bare day key is that Kyiv day: noon UTC falls on the same date in Kyiv
  const at = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso}T12:00:00Z` : iso
  return new Date(at).toLocaleDateString('uk-UA', { timeZone: KYIV_TZ, day: 'numeric', month })
}

/** «05.12.2026, 14:32:10» in Kyiv time (exports). */
export const kyivFull = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString('uk-UA', { timeZone: KYIV_TZ }) : ''

/** «м. Київ, Київська обл.» → «Київ». */
export const cityShort = (city?: string | null) =>
  String(city ?? '')
    .replace(/^(м\.|с\.|смт\.?)\s*/i, '')
    .split(',')[0]
    .trim()

/** A search param's first value (Next gives a string or an array). */
export const firstParam = (v: unknown) => (Array.isArray(v) ? v[0] : v) as string | undefined
