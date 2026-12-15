// «Курс прийому» (shared, pure): a consumable's quantity tiles told as a course — 1 pack «Вистачає на 30 днів» = 30
// days, 2 packs = 60, 3 = 90 — with the price per day and which tile is «Найвигідніше» (the lowest price per day, only
// when it is actually cheaper than one pack). Pack days come from the product (subscription.packDays, else
// landing.supply via lib/subscriptions supplyDays). Amounts in kopecks. Plain TypeScript.
import { supplyDays } from './subscriptions'

/** How many days one pack lasts, or null (no «Вистачає на …»). */
export const packDaysOf = (p: {
  subscription?: { packDays?: number | null } | null
  landing?: { supply?: string | null } | null
}) => Number(p.subscription?.packDays) || supplyDays(p.landing?.supply)

/** «30 днів» / «2 місяці»… kept in days: buyers compare «30 / 60 / 90 днів». */
export function courseDays(days: number) {
  const a = days % 100
  const b = a % 10
  return `${days} ${a > 10 && a < 20 ? 'днів' : b === 1 ? 'день' : b >= 2 && b <= 4 ? 'дні' : 'днів'}`
}

/** A price per day as text: «15 ₴» from 10 ₴, «7,50 ₴» below (kopecks in, no «≈»). */
export function perDayText(kop: number) {
  const uah = kop / 100
  if (uah >= 10) return `${Math.round(uah)} ₴`
  return `${uah.toFixed(2).replace('.', ',')} ₴`
}

/** The index of the «Найвигідніше» tile (lowest each-price, strictly below the first), or -1. */
export function bestTile(each: number[]) {
  if (each.length < 2) return -1
  let best = 0
  each.forEach((e, i) => {
    if (e < each[best]) best = i
  })
  return best > 0 && each[best] < each[0] ? best : -1
}
