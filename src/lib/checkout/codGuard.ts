// «Накладений платіж: захист від відмов» — the rules shared by the checkout (browser) and the order endpoint (server):
// - a limit: no cash on delivery above maxAmount ₴;
// - refusals: a phone that left N parcels at the post office (orders cancelled «Не забрав посилку») gets no cash on
//   delivery;
// - prepayment: P ₴ by card first, the rest at the post office — for buyers without a received order yet (new) or
//   for everyone (all);
// - risk notes for the manager's call («Перше замовлення», «1 відмова раніше», «Сума понад …»), shown on the order.
// Settings come from CheckoutSettings.codGuard (empty = off); the history is lib/checkout/codGuard.server.
// Sums in kopecks, settings in hryvnias. Plain TypeScript, no imports.

export type CodGuardSettings = {
  maxAmount?: number | null
  refusals?: number | null
  prepay?: number | null
  prepayFor?: 'new' | 'all' | null
  riskFrom?: number | null
}

export type CodHistory = { received: number; refused: number }

export type CodVerdict = {
  /** cash on delivery may be chosen */
  allowed: boolean
  /** why not, for the buyer (never names the refusals) */
  reason?: string
  /** the prepayment by card, kopecks (0 = none) */
  prepay: number
  /** notes for the manager */
  risk: string[]
}

const uah = (kop: number) =>
  `${Math.round(kop / 100)
    .toLocaleString('uk-UA')
    .replace(/\s/g, ' ')} ₴`
const pos = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : 0)

export function codVerdict(
  s: CodGuardSettings | null | undefined,
  total: number,
  h: CodHistory,
): CodVerdict {
  const max = pos(s?.maxAmount) * 100
  const refusals = pos(s?.refusals)
  const prepayKop = Math.round(pos(s?.prepay)) * 100
  const riskFrom = pos(s?.riskFrom) * 100

  const risk: string[] = []
  if (!h.received) risk.push('Перше замовлення')
  if (h.refused)
    risk.push(
      `${h.refused} ${h.refused === 1 ? 'відмова' : h.refused < 5 ? 'відмови' : 'відмов'} раніше`,
    )
  if (riskFrom && total >= riskFrom) risk.push(`Сума від ${uah(riskFrom)}`)

  if (max && total > max) {
    return {
      allowed: false,
      reason: `Накладений платіж — для замовлень до ${uah(max)}. Оплатіть карткою або переказом.`,
      prepay: 0,
      risk,
    }
  }
  if (refusals && h.refused >= refusals) {
    return {
      allowed: false,
      reason: 'Для цього замовлення накладений платіж недоступний. Оплатіть карткою або переказом.',
      prepay: 0,
      risk,
    }
  }
  const wants = prepayKop > 0 && (s?.prepayFor === 'all' || !h.received)
  // A prepayment that would cover the whole order is just a card payment
  const prepay = wants && prepayKop < total ? prepayKop : 0
  return { allowed: true, prepay, risk }
}

/** The rules in words for the chat assistant (lib/chat/ai.server); the refusals rule is never told to buyers. */
export function codFacts(s: CodGuardSettings | null | undefined): string {
  const prepay = Math.round(pos(s?.prepay)) * 100
  const max = pos(s?.maxAmount) * 100
  const out = [
    !prepay
      ? 'без передоплати'
      : s?.prepayFor === 'all'
        ? `з передоплатою ${uah(prepay)} карткою під час оформлення, решта — при отриманні`
        : `на перше замовлення — з передоплатою ${uah(prepay)} карткою під час оформлення, решта — при отриманні; хто вже отримував замовлення в нашому магазині — без передоплати`,
    max ? `лише для замовлень до ${uah(max)}` : '',
  ].filter(Boolean)
  return `Накладений платіж: ${out.join('; ')}.`
}

/** One line for the payment option: «Передоплата 150 ₴ карткою, решта — при отриманні». */
export const prepayLine = (prepay: number) =>
  `Передоплата ${uah(prepay)} карткою, решта — при отриманні`
