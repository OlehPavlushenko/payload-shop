// «Отримаєте завтра, 4 грудня, якщо замовите до 16:00»: when a parcel ordered now reaches the buyer, in Kyiv time.
// The shop dispatches on its working days before the cut-off hour (CheckoutSettings.delivery: cut-off, working
// days, holidays); the carrier takes `transitDays` (Nova Poshta ~1 day between cities) and doesn't deliver on
// Sundays. Plain TypeScript, no dependencies; shared by the product page and the cart drawer.
import { KYIV_TZ } from '@/lib/dates'

export type DeliverySettings = {
  /** «16:00» */
  cutoff?: string | null
  /** 0 = Sunday … 6 = Saturday (JS getDay); default Mon–Sat */
  workDays?: number[] | null
  /** «2026-12-25» lines */
  holidays?: string[] | null
  /** days on the way after dispatch */
  transitDays?: number | null
}

export type Estimate = {
  /** «завтра», «сьогодні», «у суботу» */
  when: string
  /** «6 грудня» */
  date: string
  /** «якщо замовите до 16:00» while today's dispatch is still possible, else null */
  orderBy: string | null
}

const WEEKDAY_AT = [
  'у неділю',
  'у понеділок',
  'у вівторок',
  'у середу',
  'у четвер',
  'у пʼятницю',
  'у суботу',
]
const MONTHS = [
  'січня',
  'лютого',
  'березня',
  'квітня',
  'травня',
  'червня',
  'липня',
  'серпня',
  'вересня',
  'жовтня',
  'листопада',
  'грудня',
]

// Kyiv calendar day and minutes of the day for a moment
function kyiv(now: Date) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: KYIV_TZ,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(now)
      .map((x) => [x.type, x.value]),
  )
  // A UTC date that stands for the Kyiv calendar day (only its Y-M-D and weekday are used)
  const day = new Date(Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day)))
  return { day, minutes: Number(p.hour) * 60 + Number(p.minute) }
}

const iso = (d: Date) => d.toISOString().slice(0, 10)
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86400_000)

export function estimateDelivery(
  s: DeliverySettings | null | undefined,
  now = new Date(),
): Estimate {
  const [h, m] = (s?.cutoff || '16:00').split(':').map(Number)
  const cutoff = (Number.isFinite(h) ? h : 16) * 60 + (Number.isFinite(m) ? m : 0)
  const work = new Set(s?.workDays?.length ? s.workDays : [1, 2, 3, 4, 5, 6])
  const holidays = new Set((s?.holidays ?? []).map((x) => x.trim()).filter(Boolean))
  const transit = Math.max(0, Math.round(s?.transitDays ?? 1))
  const isWork = (d: Date) => work.has(d.getUTCDay()) && !holidays.has(iso(d))

  const { day: today, minutes } = kyiv(now)
  // Dispatch day: today before the cut-off on a working day, else the next working day
  const shipsToday = isWork(today) && minutes < cutoff
  let ship = shipsToday ? today : addDays(today, 1)
  for (let i = 0; i < 30 && !isWork(ship); i++) ship = addDays(ship, 1)

  // On the way; the carrier doesn't hand out parcels on Sundays
  let arrive = addDays(ship, transit)
  while (arrive.getUTCDay() === 0) arrive = addDays(arrive, 1)

  const diff = Math.round((arrive.getTime() - today.getTime()) / 86400_000)
  const when = diff === 0 ? 'сьогодні' : diff === 1 ? 'завтра' : WEEKDAY_AT[arrive.getUTCDay()]
  const hh = String(Math.floor(cutoff / 60)).padStart(2, '0')
  const mm = String(cutoff % 60).padStart(2, '0')
  return {
    when,
    date: `${arrive.getUTCDate()} ${MONTHS[arrive.getUTCMonth()]}`, // «9 грудня» never split over two lines
    orderBy: shipsToday ? `якщо замовите до ${hh}:${mm}` : null,
  }
}
