// The checkout's summary card. Desktop: the right column «Ваше замовлення» (one sticky card): the cart lines
// (./OrderItems, `withItems`). Phones: the card closes the page as «Підсумок» — the lines are in the collapsible bar at
// the top (./MobileOrderBar), here only «N товарів · Змінити» that opens it. Then the goals box (free-shipping progress + the nearest hint), «Додати до замовлення»
// (./CheckoutAddons), «Маю промокод» / «Маю сертифікат» and bonuses, the totals (Cart/OrderTotals), the offer
// checkbox, the submit button (it belongs to the form #checkout-form), the error line and «Передзвоніть мені»
// (./CallbackDialog); trust lines under the card. The page keeps the column sticky (./ui useStickyFit). Uses Cart (CartSets, OrderTotals, lines), Discount/PromoCodeField,
// ./MoneyFields, ui/button and formatUAH.
'use client'

import { Loader2, ShieldCheck } from 'lucide-react'
import React from 'react'

import type { discountRowsOf, useCartLines } from '@/components/Cart/lines'
import { CartGoals, CodesRow, OrderTotals } from '@/components/Cart/OrderTotals'
import { PromoCodeField } from '@/components/Discount/PromoCodeField'
import type { CartPricingState } from '@/components/Discount/useCartPricing'
import { Button } from '@/components/ui/button'
import type { CheckoutForm } from '@/lib/checkout/options'
import { words } from '@/features/words'
import { formatUAH } from '@/lib/currency'
import { pluralUk } from '@/lib/plural'
import { orderCta } from './orderCta'
import { cn } from '@/utilities/cn'

import { CallbackDialog } from './CallbackDialog'
import { CheckoutAddons } from './CheckoutAddons'
import { BonusToggle, EarnNote, GiftCardField, type useMoney } from './MoneyFields'
import { OrderItems } from './OrderItems'
import { CheckRow } from './ui'
import type { DraftItem } from './useCheckoutDraft'
import type { DeliveryEstimate } from './useDeliveryEstimate'

const GOODS: [string, string, string] = ['товар', 'товари', 'товарів']

type Props = {
  cart: ReturnType<typeof useCartLines>
  pricing: CartPricingState
  money: ReturnType<typeof useMoney>
  /** Goods after every discount (what is to pay before bonuses and a certificate). */
  total: number
  free: boolean
  /** Nova Poshta's price for the chosen city (./useDeliveryEstimate): paid at the post office, not to the shop. */
  estimate?: DeliveryEstimate | null
  /** Cash on delivery with a prepayment by card (./useCodGuard), kopecks; 0 = none. */
  prepay?: number
  rows: ReturnType<typeof discountRowsOf>
  form: CheckoutForm
  terms: boolean
  setTerms: (v: boolean) => void
  sending: false | 'order' | 'pay'
  message: string | null
  draftKey: string
  draftItems: DraftItem[]
  termsLink?: string | null
  /** «Підписка» (app subscriptions): the consent box over the offer's, while the cart has subscribed lines. */
  subscription?: {
    lines: string
    checked: boolean
    set: (v: boolean) => void
    missing?: boolean
  } | null
  /** The app «Незавершені» on: «Передзвоніть мені» under the button. */
  callback?: boolean
  /** The column's element (CheckoutPage keeps it sticky with ./ui useStickyFit). */
  columnRef: React.Ref<HTMLElement>
  /** Desktop: the lines in the card; phones: they are in the top bar, the card shows «Змінити» instead. */
  withItems: boolean
  /** Card payment is among the shop's methods (the WayForPay trust line). */
  cardOffered: boolean
  /** Phones: open the top bar with the lines and scroll to it. */
  onEditItems?: () => void
}

export function SummaryColumn({
  estimate,
  prepay = 0,
  cart,
  pricing,
  money,
  total,
  free,
  rows,
  form,
  terms,
  setTerms,
  sending,
  message,
  draftKey,
  draftItems,
  termsLink,
  subscription,
  callback = true,
  columnRef,
  withItems,
  cardOffered,
  onEditItems,
}: Props) {
  const { lines, totalQuantity, subtotal, savings } = cart
  const p = pricing.priced

  return (
    <aside
      aria-label={withItems ? 'Ваше замовлення' : 'Підсумок замовлення'}
      className="flex min-w-0 flex-col gap-4 self-start lg:sticky"
      id="co-summary"
      ref={columnRef}
    >
      <div className="overflow-hidden rounded-lg bg-card shadow-[0_1px_2px_rgb(31_51_32/0.04),0_8px_24px_rgb(31_51_32/0.06)]">
        <div className="flex flex-col gap-5 p-5 md:p-8 lg:p-6">
          {withItems ? (
            <>
              <h2 className="flex items-baseline gap-1.5 text-lg font-bold text-heading">
                Ваше замовлення{' '}
                <span className="text-sm font-normal text-muted-foreground tabular-nums">
                  ({totalQuantity})
                </span>
              </h2>
              <OrderItems cart={cart} priced={p} />
            </>
          ) : (
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-lg font-bold text-heading">Підсумок</h2>
              <button
                className="text-sm text-muted-foreground tabular-nums underline-offset-4 hover:text-primary hover:underline"
                onClick={onEditItems}
                type="button"
              >
                {totalQuantity} {pluralUk(totalQuantity, GOODS)} ·{' '}
                <span className="font-medium text-primary underline">Змінити</span>
              </button>
            </div>
          )}
          <CartGoals
            className="rounded-xl bg-muted px-3.5 py-3"
            courier={
              form.method === 'courier' &&
              (estimate ? `≈ ${estimate.cost} ₴, оплата кур’єру` : true)
            }
            freeByCode={!!p?.freeShipping}
            goals={p?.goals}
            hints={p?.hints ?? []}
            setHints={p?.setHints}
            subtotal={total}
            threshold={p ? p.freeShippingFrom : undefined}
          />
          <CheckoutAddons inCart={lines.map((l) => l.product.id)} />
          <div className="flex flex-col gap-1 border-t border-border pt-3">
            <CodesRow>
              <PromoCodeField notes={p?.notes} state={pricing} />
              <GiftCardField state={money} />
            </CodesRow>
            <BonusToggle state={money} total={total} />
          </div>
          <OrderTotals
            after={
              <>
                {/* Cash on delivery: one line on what the post office will ask — with a prepayment, what the card pays now
                    (it is part of the total) and the rest at the post office, with Nova Poshta's fee and delivery as separate estimates */}
                {form.payment === 'cod' && prepay > 0 && money.toPay > prepay ? (
                  <p className="text-right text-xs text-balance text-muted-foreground">
                    Зараз карткою{' '}
                    <b className="font-semibold text-heading tabular-nums">{formatUAH(prepay)}</b> —
                    входить у суму замовлення. На пошті{' '}
                    <b className="font-semibold whitespace-nowrap text-heading tabular-nums">
                      {formatUAH(money.toPay - prepay)}
                    </b>
                    {estimate?.codFee ? (
                      <> + ≈&nbsp;{estimate.codFee}&nbsp;₴ комісії Нової Пошти</>
                    ) : null}
                    {!free && estimate?.cost ? (
                      <> + ≈&nbsp;{estimate.cost}&nbsp;₴ доставка</>
                    ) : null}
                  </p>
                ) : form.payment === 'cod' && estimate?.codFee ? (
                  <p className="text-right text-xs text-balance text-muted-foreground">
                    ≈&nbsp;{estimate.codFee}&nbsp;₴ комісії Нової Пошти при отриманні
                  </p>
                ) : null}
                <EarnNote state={money} />
              </>
            }
            delivery={
              free
                ? 'Безкоштовно'
                : estimate
                  ? `≈ ${estimate.cost} ₴ ${form.method === 'courier' ? 'кур’єру' : 'на пошті'}`
                  : 'За тарифами перевізника'
            }
            discounts={rows}
            goods={p ? p.subtotal : subtotal}
            payments={[
              ...(money.bonusUse > 0
                ? [{ id: 'bonus', label: 'Оплачено бонусами', amount: money.bonusUse }]
                : []),
              ...(money.giftUse > 0
                ? [{ id: 'gift', label: `Сертифікат ${money.gift?.code}`, amount: money.giftUse }]
                : []),
            ]}
            savings={savings + rows.reduce((s, r) => s + r.amount, 0)}
            total={money.toPay}
            totalLabel={money.toPay < total ? 'До оплати' : 'Разом'}
          />
        </div>

        <div className="flex flex-col gap-3 px-5 pb-5 md:px-8 md:pb-8 lg:px-6 lg:pb-6">
          {subscription && (
            <div
              className={cn(
                'rounded-[10px] bg-secondary/60 p-3 outline outline-1 outline-transparent transition-colors',
                subscription.missing &&
                  !subscription.checked &&
                  'bg-destructive/8 outline-destructive/50',
              )}
            >
              <CheckRow checked={subscription.checked} onChange={subscription.set}>
                <span className="block font-semibold text-heading">
                  Оформлюю підписку: {subscription.lines}
                </span>
                <span className="mt-0.5 block text-xs text-pretty">
                  Перед кожною доставкою отримаю нагадування, замовлення створюється лише після мого
                  підтвердження. Скасувати можна будь&#8209;коли.
                </span>
              </CheckRow>
            </div>
          )}
          <CheckRow checked={terms} onChange={setTerms}>
            Погоджуюсь з умовами{' '}
            <a
              className="text-primary underline underline-offset-2"
              href={termsLink || '/terms-and-conditions'}
              target="_blank"
            >
              публічної&nbsp;оферти
            </a>
          </CheckRow>
          {/* Looks inactive until the offer is accepted, but still answers a click with «Підтвердіть згоду…»
              (a truly disabled button would give no hint why nothing happens) */}
          <Button
            aria-disabled={!terms || undefined}
            className={cn(orderCta, !terms && !sending && 'opacity-45 shadow-none hover:bg-sale')}
            size="lg"
            disabled={!!sending}
            form="checkout-form"
            id="co-submit"
            type="submit"
          >
            {sending ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                {sending === 'pay' ? 'Переходимо до оплати…' : 'Оформлюємо…'}
              </>
            ) : form.payment === 'card' && money.toPay > 0 ? (
              <>Оплатити {formatUAH(money.toPay)}</>
            ) : prepay > 0 && money.toPay > prepay ? (
              <>Оплатити передоплату {formatUAH(prepay)}</>
            ) : (
              'Підтвердити замовлення'
            )}
          </Button>
          <p
            aria-live="assertive"
            className={cn(
              'rounded-[10px] text-sm text-destructive',
              message ? 'bg-destructive/8 px-3 py-2.5' : 'sr-only',
            )}
            role="alert"
          >
            {message}
          </p>
          {callback && (
            <CallbackDialog
              draftKey={draftKey}
              form={form}
              highlight={!!message}
              items={draftItems}
            />
          )}
        </div>
      </div>
      <ul className="flex flex-col gap-1.5 px-5 text-xs text-muted-foreground md:px-8 lg:px-6">
        {[
          words.checkoutTrust,
          cardOffered && 'Безпечна оплата через WayForPay',
          'Повернення протягом 14 днів',
        ]
          .filter((t): t is string => !!t)
          .map((t) => (
            <li className="flex items-center gap-2" key={t}>
              <ShieldCheck className="size-3.5 text-primary" />
              {t}
            </li>
          ))}
      </ul>
    </aside>
  )
}
