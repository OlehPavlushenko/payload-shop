// The checkout's right column, «Ваше замовлення» (one sticky card): the cart lines (editable; the first 3, then
// «Показати ще N» / «Згорнути»), the goals box (free-shipping progress + the nearest hint), «Додати до замовлення»
// (./CheckoutAddons), «Маю промокод» / «Маю сертифікат» and bonuses, the totals (Cart/OrderTotals), the offer
// checkbox, the submit button (it belongs to the form #checkout-form), the error line and «Передзвоніть мені»
// (./CallbackDialog); trust lines under the card. The page keeps the column sticky (./ui useStickyFit). Uses Cart (CartSets, OrderTotals, lines), Discount/PromoCodeField,
// ./MoneyFields, ui/button and formatUAH.
'use client'

import { ChevronDown, Loader2, ShieldCheck } from 'lucide-react'
import React, { useEffect, useRef, useState } from 'react'

import { CartItems } from '@/components/Cart/CartSets'
import type { discountRowsOf, useCartLines } from '@/components/Cart/lines'
import { CartGoals, CodesRow, OrderTotals } from '@/components/Cart/OrderTotals'
import { PromoCodeField } from '@/components/Discount/PromoCodeField'
import type { CartPricingState } from '@/components/Discount/useCartPricing'
import { Button } from '@/components/ui/button'
import type { CheckoutForm } from '@/lib/checkout/options'
import { formatUAH } from '@/lib/currency'
import { cn } from '@/utilities/cn'

import { CallbackDialog } from './CallbackDialog'
import { CheckoutAddons } from './CheckoutAddons'
import { BonusToggle, EarnNote, GiftCardField, type useMoney } from './MoneyFields'
import { CheckRow } from './ui'
import type { DraftItem } from './useCheckoutDraft'

type Props = {
  cart: ReturnType<typeof useCartLines>
  pricing: CartPricingState
  money: ReturnType<typeof useMoney>
  /** Goods after every discount (what is to pay before bonuses and a certificate). */
  total: number
  free: boolean
  rows: ReturnType<typeof discountRowsOf>
  form: CheckoutForm
  terms: boolean
  setTerms: (v: boolean) => void
  sending: false | 'order' | 'pay'
  message: string | null
  draftKey: string
  draftItems: DraftItem[]
  termsLink?: string | null
  /** The column's element (CheckoutPage keeps it sticky with ./ui useStickyFit). */
  columnRef: React.RefObject<HTMLElement | null>
}

export function SummaryColumn({ cart, pricing, money, total, free, rows, form, terms, setTerms, sending, message, draftKey, draftItems, termsLink, columnRef }: Props) {
  const { lines, totalQuantity, subtotal, savings, bundleGroups, bundlePartial } = cart
  const p = pricing.priced
  // All items or the first 3
  const [allItems, setAllItems] = useState(false)
  const [itemCount, setItemCount] = useState(0)
  const itemsRef = useRef<HTMLUListElement>(null)
  useEffect(() => {
    const ul = itemsRef.current
    if (!ul) return
    const count = () => setItemCount(ul.children.length)
    count()
    const mo = new MutationObserver(count)
    mo.observe(ul, { childList: true })
    return () => mo.disconnect()
  })

  return (
    <aside aria-label="Ваше замовлення" className="flex min-w-0 flex-col gap-4 self-start lg:sticky" id="co-summary" ref={columnRef}>
      <div className="overflow-hidden rounded-[var(--radius)] bg-card shadow-[0_1px_2px_rgb(31_51_32/0.04),0_8px_24px_rgb(31_51_32/0.06)]">
        <div className="flex flex-col gap-5 p-5 md:p-6">
          <h2 className="flex items-baseline gap-1.5 text-lg font-bold text-heading">
            Ваше замовлення <span className="text-sm font-normal text-muted-foreground tabular-nums">({totalQuantity})</span>
          </h2>
          <div>
            <ul
              aria-label="Товари"
              className={cn('-my-2', !allItems && '[&>li:nth-child(n+4)]:hidden')}
              id="co-items"
              ref={itemsRef}
            >
              <CartItems groups={bundleGroups} lines={lines} partial={bundlePartial} priced={p} />
            </ul>
            {itemCount > 3 && (
              <button
                aria-controls="co-items"
                aria-expanded={allItems}
                className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-heading underline-offset-4 hover:text-primary hover:underline"
                onClick={() => setAllItems(!allItems)}
                type="button"
              >
                {allItems ? 'Згорнути' : `Показати ще ${itemCount - 3}`}
                <ChevronDown aria-hidden className={cn('size-4 transition-transform', allItems && 'rotate-180')} />
              </button>
            )}
          </div>
          <CartGoals
            className="rounded-xl bg-muted px-3.5 py-3"
            freeByCode={!!p?.freeShipping}
            hints={p?.hints ?? []}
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
            after={<EarnNote state={money} />}
            delivery={free ? 'Безкоштовно' : 'За тарифами перевізника'}
            discounts={rows}
            goods={p ? p.subtotal : subtotal}
            payments={[
              ...(money.bonusUse > 0 ? [{ id: 'bonus', label: 'Оплачено бонусами', amount: money.bonusUse }] : []),
              ...(money.giftUse > 0 ? [{ id: 'gift', label: `Сертифікат ${money.gift?.code}`, amount: money.giftUse }] : []),
            ]}
            savings={savings + rows.reduce((s, r) => s + r.amount, 0)}
            total={money.toPay}
            totalLabel={money.toPay < total ? 'До оплати' : 'Разом'}
          />
        </div>

        <div className="flex flex-col gap-3 px-5 pb-5 md:px-6 md:pb-6">
          <CheckRow checked={terms} onChange={setTerms}>
            Погоджуюсь з умовами{' '}
            <a className="text-primary underline underline-offset-2" href={termsLink || '/terms-and-conditions'} target="_blank">
              публічної оферти
            </a>
          </CheckRow>
          <Button
            className="h-13 w-full text-base font-semibold tabular-nums"
            size="lg"
            disabled={!!sending}
            form="checkout-form"
            type="submit"
          >
            {sending ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                {sending === 'pay' ? 'Переходимо до оплати…' : 'Оформлюємо…'}
              </>
            ) : form.payment === 'card' && money.toPay > 0 ? (
              <>Оплатити {formatUAH(money.toPay)}</>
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
          <CallbackDialog draftKey={draftKey} form={form} highlight={!!message} items={draftItems} />
        </div>
      </div>
      <ul className="flex flex-col gap-1.5 px-2 text-xs text-muted-foreground">
        {['Офіційна продукція CHOICE', 'Безпечна оплата через WayForPay', 'Повернення протягом 14 днів'].map((t) => (
          <li className="flex items-center gap-2" key={t}>
            <ShieldCheck className="size-3.5 text-primary" />
            {t}
          </li>
        ))}
      </ul>
    </aside>
  )
}
