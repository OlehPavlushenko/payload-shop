// Bonuses, the arithmetic shared by the server and the pages (1 бонус = 1 ₴; sums in kopecks): how many a purchase
// earns (a percent of what is paid for goods, whole hryvnias, rounded down) and how much of an order may be paid with
// them (a share of the goods after discounts, whole hryvnias). Settings from CheckoutSettings.bonuses.

export type BonusSettings = { enabled: boolean; percent: number; maxShare: number }

export const bonusSettingsOf = (
  s?: { enabled?: boolean | null; percent?: number | null; maxShare?: number | null } | null,
): BonusSettings => ({
  enabled: s?.enabled ?? true,
  percent: Math.max(0, Math.min(50, s?.percent ?? 3)),
  maxShare: Math.max(0, Math.min(100, s?.maxShare ?? 30)),
})

/** Bonuses (kopecks, whole hryvnias) for paying `kop` for goods. */
export const bonusEarned = (kop: number, s: BonusSettings) =>
  s.enabled ? Math.floor((kop * s.percent) / 100 / 100) * 100 : 0

/** The most bonuses (kopecks, whole hryvnias) an order with goods for `kop` may take. */
export const bonusMaxSpend = (kop: number, s: BonusSettings) =>
  s.enabled ? Math.floor((kop * s.maxShare) / 100 / 100) * 100 : 0

/** «120 бонусів» with the right Ukrainian ending. */
export function bonusWord(n: number) {
  const a = Math.abs(n) % 100
  const b = a % 10
  if (a > 10 && a < 20) return `${n} бонусів`
  if (b === 1) return `${n} бонус`
  if (b >= 2 && b <= 4) return `${n} бонуси`
  return `${n} бонусів`
}
