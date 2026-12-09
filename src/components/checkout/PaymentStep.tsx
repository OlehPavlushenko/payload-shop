// Step 3 of the checkout, «Оплата»: the shop's payment ways as cards (card via WayForPay with the payment marks,
// cash on delivery, bank transfer) and «+ Додати коментар до замовлення» (opens a textarea; open when there is one).
// Uses lib/checkout/options PAYMENTS, ./useCheckoutForm's state, ./ui Step and Footer/PaymentIcons.
'use client'

import React from 'react'

import { PaymentIcons } from '@/components/Footer/PaymentIcons'
import { PAYMENTS, type PaymentType } from '@/lib/checkout/options'
import { cn } from '@/utilities/cn'

import { Step } from './ui'
import type { DeliveryEstimate } from './useDeliveryEstimate'
import type { CheckoutFormState } from './useCheckoutForm'

type Props = {
  state: Pick<CheckoutFormState, 'form' | 'set'>
  payments: PaymentType[]
  /** Nova Poshta's price for the chosen city (./useDeliveryEstimate): the cash on delivery fee in hryvnias. */
  estimate?: DeliveryEstimate | null
}

export function PaymentStep({ state, payments, estimate }: Props) {
  const { form, set } = state
  return (
    <Step n={3} title="Оплата">
      <div aria-label="Спосіб оплати" className="flex flex-col gap-2" role="radiogroup">
        {payments.map((p) => (
          <label
            className={cn(
              'flex cursor-pointer items-center gap-4 rounded-[14px] border border-border bg-card px-4 py-3.5 transition-colors hover:border-primary/50 has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50',
              form.payment === p && 'border-primary bg-primary/5 shadow-[inset_0_0_0_1px_var(--primary)]',
            )}
            key={p}
          >
            <input
              checked={form.payment === p}
              className="size-4.5 shrink-0 accent-primary"
              id={p === payments[0] ? 'co-payment' : undefined}
              name="payment"
              onChange={() => set('payment', p)}
              type="radio"
              value={p}
            />
            <span className="flex flex-1 flex-col gap-0.5">
              <b className="text-sm font-semibold text-heading">{PAYMENTS[p].label}</b>
              <small className="text-xs text-muted-foreground">
                {p === 'cod' && estimate?.codFee
                  ? `Оплата при отриманні, комісія Нової Пошти ≈ ${estimate.codFee} ₴`
                  : PAYMENTS[p].hint}
              </small>
            </span>
            {p === 'card' && (
              <span className="hidden shrink-0 md:block">
                <PaymentIcons />
              </span>
            )}
          </label>
        ))}
      </div>
      <details className="group" open={!!form.comment || undefined}>
        <summary className="w-fit cursor-pointer list-none text-sm text-primary [&::-webkit-details-marker]:hidden">
          <span className="group-open:hidden">+ </span>
          <span className="hidden group-open:inline">− </span>
          Додати коментар до замовлення
        </summary>
        <textarea
          aria-label="Коментар до замовлення"
          className="mt-2 w-full rounded-(--radius) border border-input bg-card px-3 py-2 text-base outline-none sm:text-sm focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
          maxLength={1000}
          onChange={(e) => set('comment', e.target.value)}
          placeholder="Наприклад, зручний час для дзвінка"
          rows={2}
          value={form.comment}
        />
      </details>
    </Step>
  )
}
