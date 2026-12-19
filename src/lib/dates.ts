// The shop's clock: Kyiv time for everything people read (orders, e-mails, admin lists, deadlines). One constant,
// so no file spells the zone itself, and the Kyiv day / midnight (analytics, the orders list's «Період»). Plain
// TypeScript (browser and server).

/** The shop's time zone. */
export const KYIV_TZ = 'Europe/Kyiv'

// One formatter for every call: toLocaleDateString(…, { timeZone }) builds a new one each time (~80 µs), which
// made the admin's period pages take seconds over thousands of orders (scale test, docs/scale-test.md).
const KYIV_DAY = new Intl.DateTimeFormat('en-CA', { timeZone: KYIV_TZ })
/** «2026-12-09»: the day in Kyiv. */
export const kyivDay = (d: Date | string | number = Date.now()) => KYIV_DAY.format(new Date(d))

/** Midnight in Kyiv of a «YYYY-MM-DD» day as a Date (+02:00 in winter, +03:00 in summer). */
export function kyivMidnight(day: string): Date {
  const guess = new Date(`${day}T00:00:00Z`)
  const kyiv = new Date(guess.toLocaleString('en-US', { timeZone: KYIV_TZ }))
  const utc = new Date(guess.toLocaleString('en-US', { timeZone: 'UTC' }))
  return new Date(guess.getTime() - (kyiv.getTime() - utc.getTime()))
}
