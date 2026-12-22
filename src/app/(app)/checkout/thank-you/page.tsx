// /checkout/thank-you?order=<number>&t=<token>: the order's status page after the checkout (like BioHarmony's
// bh-order-status). The secret token from the link opens it (no sign-in needed). It shows, from the database:
// paid (card), accepted (cash on delivery), accepted + bank details to pay (bank transfer), waiting for the bank
// (re-reads itself), or a declined card with «Спробувати ще раз» / «Оплачу при отриманні». Below: the order's
// lines (as ordered), totals, delivery, recipient and payment, then «Вам також сподобається» (bestsellers, without what was just bought).
// The ad pixels' purchase (app «ads», components/AdPixels/Purchase) once the order counts as a sale; for them the token
// leaves the address for a cookie (lib/ads/privateUrl), so the page takes it from either.
// Between them: «Статус у Telegram» and «Фіскальний чек» (components/checkout/OrderUpdates) — for buyers without email.
// An order of a subscription links to its page («Керувати підпискою»). A gift certificate purchase says where the code went instead of the delivery words.
// Uses the Payload Local API, lib/checkout, CheckoutSettings global, OrderActions, ProductList block, formatUAH.
import configPromise from '@payload-config'
import { Check, Clock, X } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { cookies } from 'next/headers'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { ProductListBlock } from '@/blocks/ProductList/Component'
import { PaymentRetry, WaitForPayment } from '@/components/checkout/OrderActions'
import { OrderUpdates, type ReceiptState } from '@/components/checkout/OrderUpdates'
import { AdPurchase } from '@/components/AdPixels/Purchase'
import { orderKeyCookie } from '@/lib/ads/privateUrl'
import { featureOn } from '@/lib/features'
import { OrderDetails } from '@/components/order/OrderDetails'
import { Button } from '@/components/ui/button'
import type { PaymentType } from '@/lib/checkout/options'
import { awaitsPrepay, orderByToken } from '@/lib/checkout/orderPay.server'
import { buyerTelegramLink } from '@/lib/buyerTelegram.server'
import { checkboxConfigured } from '@/lib/checkbox.server'
import { formatUAH } from '@/lib/currency'
import { orderSubs } from '@/lib/orders/orderSubs.server'
import { getCachedGlobal } from '@/utilities/getGlobals'
import { cn } from '@/utilities/cn'

export const dynamic = 'force-dynamic'

type Props = { searchParams: Promise<{ order?: string; t?: string }> }

export default async function ThankYou({ searchParams }: Props) {
  const { order: number, t } = await searchParams
  const payload = await getPayload({ config: configPromise })
  const key = t ?? (await cookies()).get(orderKeyCookie(String(number)))?.value
  const order = await orderByToken(payload, number, key)
  if (!order) notFound()

  const [settings, { docs: hits }] = await Promise.all([
    getCachedGlobal('checkout-settings', 0)(),
    payload.find({
      collection: 'categories',
      where: { slug: { equals: 'hit-products' } },
      limit: 1,
      depth: 0,
      overrideAccess: false,
    }),
  ])

  const type = (order.payment?.type ?? 'cod') as PaymentType
  const ps = order.paymentStatus
  const state =
    order.status === 'cancelled'
      ? 'cancelled'
      : ps === 'paid'
        ? 'paid'
        : ps === 'failed'
          ? 'failed'
          : type === 'card' || awaitsPrepay(order)
            ? 'waiting'
            : type === 'bank'
              ? 'bank'
              : 'accepted'

  const head = {
    paid: {
      icon: 'ok',
      title: 'Дякуємо! Замовлення оплачено',
      text: 'Оплату отримали. Готуємо посилку до відправлення.',
    },
    accepted: {
      icon: 'ok',
      title: 'Дякуємо! Замовлення прийнято',
      text:
        order.delivery?.method === 'courier'
          ? 'Оплата — кур’єру при отриманні.'
          : 'Оплата — при отриманні посилки.',
    },
    bank: {
      icon: 'ok',
      title: 'Замовлення прийнято',
      text: 'Залишилось оплатити за реквізитами нижче — відправимо, щойно надійдуть кошти.',
    },
    waiting: {
      icon: 'wait',
      title: 'Чекаємо підтвердження оплати',
      text: 'Банк ще обробляє платіж. Сторінка оновиться сама.',
    },
    failed: {
      icon: 'fail',
      title: 'Оплата не пройшла',
      text: 'Замовлення збережене. Спробуйте оплатити ще раз або оберіть оплату при отриманні.',
    },
    cancelled: {
      icon: 'fail',
      title: 'Замовлення скасовано',
      text: 'Якщо це помилка — напишіть нам.',
    },
  }[state]
  // Cash on delivery with a prepayment: say what the card paid / pays and what is left for the post office
  const prepay = type === 'cod' ? (order.payment?.prepay ?? 0) : 0
  if (prepay) {
    const rest = formatUAH((order.amount ?? 0) - prepay)
    if (state === 'waiting')
      Object.assign(head, {
        title: 'Чекаємо передоплату',
        text: `Передоплата ${formatUAH(prepay)} обробляється. Решту ${rest} — при отриманні.`,
      })
    if (state === 'failed')
      Object.assign(head, {
        title: 'Передоплата не пройшла',
        text: `Замовлення збережене. Спробуйте оплатити передоплату ${formatUAH(prepay)} ще раз.`,
      })
    if (state === 'accepted')
      Object.assign(head, {
        text: `Передоплату ${formatUAH(prepay)} отримали. Решту ${rest} — при отриманні посилки.`,
      })
  }
  // A gift certificate purchase: where the code went (it is issued once the payment arrives)
  const gift = order.gift?.recipientEmail ? order.gift : null
  if (gift && state === 'paid') {
    Object.assign(head, {
      title: 'Дякуємо! Сертифікат надіслано',
      text: gift.codes
        ? `Код ${gift.codes} уже на ${gift.recipientEmail}.`
        : `Надсилаємо сертифікат на ${gift.recipientEmail}.`,
    })
  }

  // The receipt: ready (Checkbox made it), being made (just paid by card), or the carrier's (cash on delivery)
  const fiscal = checkboxConfigured()
  const receipt: ReceiptState = order.payment?.receiptUrl
    ? { kind: 'ready', url: order.payment.receiptUrl }
    : fiscal &&
        state === 'paid' &&
        type === 'card' &&
        settings.fiscal?.cardAuto !== false &&
        !order.payment?.receiptError
      ? { kind: 'pending' }
      : fiscal && state === 'accepted' && type === 'cod' && settings.fiscal?.codByCarrier !== false
        ? { kind: 'carrier' }
        : null
  const telegramUrl = state === 'cancelled' ? null : await buyerTelegramLink(order)

  const call = gift
    ? ''
    : order.contact?.dontCall
      ? 'Не телефонуватимемо — надішлемо номер ТТН, коли відправимо.'
      : 'Менеджер зателефонує, щоб підтвердити замовлення.'

  return (
    <>
      {state === 'waiting' && <WaitForPayment />}
      {featureOn('ads') && (state === 'paid' || state === 'accepted' || state === 'bank') && (
        <AdPurchase
          email={order.customerEmail}
          items={(
            (order.lines as
              | {
                  product: number
                  variant: number | null
                  title: string
                  options?: string
                  price: number
                  quantity: number
                }[]
              | null) ?? []
          ).map((l) => ({
            id: l.product,
            variant: l.variant,
            title: l.title,
            options: l.options,
            price: l.price,
            quantity: l.quantity,
          }))}
          number={order.orderNumber!}
          phone={order.contact?.phone}
          total={order.amount ?? 0}
        />
      )}
      <section className="bg-muted pt-10 pb-14 md:pt-14">
        <div className="container flex max-w-3xl flex-col gap-6">
          <div className="flex flex-col items-center gap-3 rounded-lg bg-card px-5 py-10 text-center shadow-sm md:px-10">
            <span
              className={cn(
                'flex size-16 items-center justify-center rounded-full text-white',
                head.icon === 'ok'
                  ? 'bg-primary'
                  : head.icon === 'wait'
                    ? 'bg-amber-500'
                    : 'bg-destructive',
              )}
            >
              {head.icon === 'ok' ? (
                <Check className="size-8" strokeWidth={3} />
              ) : head.icon === 'wait' ? (
                <Clock className="size-8" />
              ) : (
                <X className="size-8" strokeWidth={3} />
              )}
            </span>
            <h1 className="font-heading text-[clamp(1.7rem,1.2vw+1.3rem,2.3rem)] font-bold text-balance text-heading">
              {head.title}
            </h1>
            <p className="text-sm text-muted-foreground">
              Номер замовлення <b className="text-heading tabular-nums">№{order.orderNumber}</b>
              {order.customerEmail && <> · підтвердження на {order.customerEmail}</>}
            </p>
            <p className="max-w-lg text-[15px] text-foreground">
              {head.text} {state !== 'failed' && state !== 'cancelled' && call}
            </p>

            {state === 'failed' && order.accessToken && (
              <div className="mt-2">
                <PaymentRetry
                  order={order.orderNumber!}
                  prepay={!!prepay}
                  token={order.accessToken}
                />
              </div>
            )}

            {state === 'bank' && (
              <div className="mt-3 w-full max-w-lg rounded-xl bg-muted p-5 text-left text-sm">
                <h2 className="mb-3 font-semibold text-heading">Реквізити для оплати</h2>
                <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1.5">
                  <dt className="text-muted-foreground">Отримувач</dt>
                  <dd className="text-heading">{settings.bank?.receiver}</dd>
                  <dt className="text-muted-foreground">IBAN</dt>
                  <dd className="text-heading tabular-nums wrap-anywhere">{settings.bank?.iban}</dd>
                  <dt className="text-muted-foreground">ЄДРПОУ / ІПН</dt>
                  <dd className="text-heading tabular-nums">{settings.bank?.code}</dd>
                  <dt className="text-muted-foreground">Сума</dt>
                  <dd className="font-semibold text-heading tabular-nums">
                    {formatUAH(order.amount ?? 0)}
                  </dd>
                  <dt className="text-muted-foreground">Призначення</dt>
                  <dd className="text-heading">Оплата замовлення №{order.orderNumber}</dd>
                </dl>
                {settings.bank?.note && (
                  <p className="mt-3 text-xs text-sale">{settings.bank.note}</p>
                )}
              </div>
            )}

            <Button
              asChild
              className="mt-3 px-8"
              size="lg"
              variant={state === 'failed' ? 'ghost' : 'default'}
            >
              <Link href="/shop">Продовжити покупки</Link>
            </Button>
          </div>

          {order.accessToken && (
            <OrderUpdates
              email={order.customerEmail}
              linked={!!order.contact?.telegramChat}
              order={order.orderNumber!}
              receipt={receipt}
              telegramUrl={telegramUrl}
              token={order.accessToken}
            />
          )}

          {/* «Підписка» (app subscriptions): the order belongs to one — the page to manage it */}
          {/* A subscription is its own card inside the order (OrderDetails → lib/orders/composition) */}
          <OrderDetails
            order={order}
            subs={featureOn('subscriptions') ? await orderSubs(payload, order) : []}
          />
        </div>
      </section>

      {hits[0] && (
        <div className="py-14">
          <ProductListBlock
            blockType="productList"
            category={hits[0]}
            exclude={(order.items ?? [])
              .map((i) => (typeof i.product === 'object' ? i.product?.id : i.product))
              .filter((x): x is number => typeof x === 'number')}
            heading="Вам також сподобається"
            layout="slider"
            limit={8}
            linkLabel="Дивитися всі"
          />
        </div>
      )}
    </>
  )
}

export const metadata: Metadata = {
  title: 'Замовлення прийнято',
  robots: { index: false },
}
