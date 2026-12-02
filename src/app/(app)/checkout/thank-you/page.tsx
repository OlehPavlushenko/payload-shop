// /checkout/thank-you?order=<number>&t=<token>: the order's status page after the checkout (like BioHarmony's
// bh-order-status). The secret token from the link opens it (no sign-in needed). It shows, from the database:
// paid (card), accepted (cash on delivery), accepted + bank details to pay (bank transfer), waiting for the bank
// (re-reads itself), or a declined card with «Спробувати ще раз» / «Оплачу при отриманні». Below: the order's
// lines (as ordered), totals, delivery, recipient and payment, then «Вам також сподобається» (bestsellers).
// Uses the Payload Local API, lib/checkout, CheckoutSettings global, OrderActions, ProductList block, formatUAH.
import configPromise from '@payload-config'
import { Check, Clock, X } from 'lucide-react'
import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { ProductListBlock } from '@/blocks/ProductList/Component'
import { PaymentRetry, WaitForPayment } from '@/components/checkout/OrderActions'
import { Button } from '@/components/ui/button'
import { PAYMENTS, type PaymentType } from '@/lib/checkout/options'
import { orderByToken, type OrderLine } from '@/lib/checkout/placeOrder.server'
import { formatUAH } from '@/lib/currency'
import { getCachedGlobal } from '@/utilities/getGlobals'
import { cn } from '@/utilities/cn'

export const dynamic = 'force-dynamic'

type Props = { searchParams: Promise<{ order?: string; t?: string }> }

export default async function ThankYou({ searchParams }: Props) {
  const { order: number, t } = await searchParams
  const payload = await getPayload({ config: configPromise })
  const order = await orderByToken(payload, number, t)
  if (!order) notFound()

  const settings = await getCachedGlobal('checkout-settings', 0)()
  const { docs: hits } = await payload.find({
    collection: 'categories',
    where: { slug: { equals: 'hit-products' } },
    limit: 1,
    depth: 0,
  })

  const type = (order.payment?.type ?? 'cod') as PaymentType
  const ps = order.paymentStatus
  const state =
    order.status === 'cancelled'
      ? 'cancelled'
      : ps === 'paid'
        ? 'paid'
        : ps === 'failed'
          ? 'failed'
          : type === 'card'
            ? 'waiting'
            : type === 'bank'
              ? 'bank'
              : 'accepted'

  const head = {
    paid: { icon: 'ok', title: 'Дякуємо! Замовлення оплачено', text: 'Оплату отримали. Готуємо посилку до відправлення.' },
    accepted: { icon: 'ok', title: 'Дякуємо! Замовлення прийнято', text: 'Оплата — при отриманні у відділенні.' },
    bank: { icon: 'ok', title: 'Замовлення прийнято', text: 'Залишилось оплатити за реквізитами нижче — відправимо, щойно надійдуть кошти.' },
    waiting: { icon: 'wait', title: 'Чекаємо підтвердження оплати', text: 'Банк ще обробляє платіж. Сторінка оновиться сама.' },
    failed: { icon: 'fail', title: 'Оплата не пройшла', text: 'Замовлення збережене. Спробуйте оплатити ще раз або оберіть оплату при отриманні.' },
    cancelled: { icon: 'fail', title: 'Замовлення скасовано', text: 'Якщо це помилка — напишіть нам.' },
  }[state]

  const lines = (order.lines ?? []) as OrderLine[]
  const call = order.contact?.dontCall
    ? 'Не телефонуватимемо — надішлемо номер ТТН, коли відправимо.'
    : 'Менеджер зателефонує, щоб підтвердити замовлення.'

  return (
    <>
      {state === 'waiting' && <WaitForPayment />}
      <section className="bg-muted pt-10 pb-14 md:pt-14">
        <div className="container flex max-w-3xl flex-col gap-6">
          <div className="flex flex-col items-center gap-3 rounded-[var(--radius)] bg-card px-5 py-10 text-center shadow-sm md:px-10">
            <span
              className={cn(
                'flex size-16 items-center justify-center rounded-full text-white',
                head.icon === 'ok' ? 'bg-primary' : head.icon === 'wait' ? 'bg-amber-500' : 'bg-destructive',
              )}
            >
              {head.icon === 'ok' ? <Check className="size-8" strokeWidth={3} /> : head.icon === 'wait' ? <Clock className="size-8" /> : <X className="size-8" strokeWidth={3} />}
            </span>
            <h1 className="font-heading text-[clamp(1.7rem,1.2vw+1.3rem,2.3rem)] font-bold text-balance text-heading">{head.title}</h1>
            <p className="text-sm text-muted-foreground">
              Номер замовлення <b className="text-heading tabular-nums">№{order.orderNumber}</b>
              {order.customerEmail && <> · підтвердження на {order.customerEmail}</>}
            </p>
            <p className="max-w-lg text-[15px] text-foreground">
              {head.text} {state !== 'failed' && state !== 'cancelled' && call}
            </p>

            {state === 'failed' && order.accessToken && (
              <div className="mt-2">
                <PaymentRetry order={order.orderNumber!} token={order.accessToken} />
              </div>
            )}

            {state === 'bank' && (
              <div className="mt-3 w-full max-w-lg rounded-xl bg-muted p-5 text-left text-sm">
                <h2 className="mb-3 font-semibold text-heading">Реквізити для оплати</h2>
                <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1.5">
                  <dt className="text-muted-foreground">Отримувач</dt>
                  <dd className="text-heading">{settings.bank?.receiver}</dd>
                  <dt className="text-muted-foreground">IBAN</dt>
                  <dd className="text-heading tabular-nums [overflow-wrap:anywhere]">{settings.bank?.iban}</dd>
                  <dt className="text-muted-foreground">ЄДРПОУ / ІПН</dt>
                  <dd className="text-heading tabular-nums">{settings.bank?.code}</dd>
                  <dt className="text-muted-foreground">Сума</dt>
                  <dd className="font-semibold text-heading tabular-nums">{formatUAH(order.amount ?? 0)}</dd>
                  <dt className="text-muted-foreground">Призначення</dt>
                  <dd className="text-heading">Оплата замовлення №{order.orderNumber}</dd>
                </dl>
                {settings.bank?.note && <p className="mt-3 text-xs text-sale">{settings.bank.note}</p>}
              </div>
            )}

            <Button asChild className="mt-3 px-8" size="lg" variant={state === 'failed' ? 'ghost' : 'default'}>
              <Link href="/shop">Продовжити покупки</Link>
            </Button>
          </div>

          <div className="rounded-[var(--radius)] bg-card p-5 shadow-sm md:p-8">
            <h2 className="mb-4 text-lg font-bold text-heading">Ваше замовлення</h2>
            <ul className="divide-y divide-border border-y border-border">
              {lines.map((l, i) => (
                <li className="flex items-center gap-4 py-3" key={i}>
                  <span className="relative size-16 shrink-0 overflow-hidden rounded-[10px] bg-secondary">
                    {l.image && <Image alt="" className="object-cover" fill sizes="64px" src={l.image} />}
                  </span>
                  <span className="min-w-0 flex-1 text-sm">
                    <Link className="line-clamp-2 font-medium text-heading hover:text-primary" href={`/products/${l.slug}`}>
                      {l.title}
                    </Link>
                    {l.options && <span className="block text-xs text-muted-foreground">{l.options}</span>}
                    <span className="block text-xs text-muted-foreground tabular-nums">
                      {l.quantity} × {formatUAH(l.price)}
                    </span>
                  </span>
                  <span className="text-sm font-semibold text-heading tabular-nums">{formatUAH(l.price * l.quantity)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-4 flex flex-col gap-2 text-sm">
              <Row label="Товари">{formatUAH(order.totals?.subtotal ?? 0)}</Row>
              {(order.totals?.discount ?? 0) > 0 && (
                <Row label={`Знижка за кодом ${order.totals?.discountCode}`}>
                  <span className="font-semibold text-sale">−{formatUAH(order.totals!.discount!)}</span>
                </Row>
              )}
              <Row label="Доставка">{order.delivery?.free ? 'Безкоштовно' : 'За тарифами перевізника'}</Row>
              <div className="mt-1 flex items-baseline justify-between border-t border-border pt-3">
                <dt className="font-bold text-heading">Разом</dt>
                <dd className="text-xl font-bold text-heading tabular-nums">{formatUAH(order.amount ?? 0)}</dd>
              </div>
            </dl>

            <div className="mt-6 grid gap-5 border-t border-border pt-5 text-sm md:grid-cols-3">
              <Info title="Доставка">{order.delivery?.summary}</Info>
              <Info title="Отримувач">
                {order.contact?.fullName}
                <br />
                <span className="tabular-nums">{order.contact?.phone}</span>
              </Info>
              <Info title="Оплата">
                {PAYMENTS[type]?.label}
                <br />
                <span className="text-muted-foreground">
                  {{ paid: 'Оплачено', pending: 'Очікує оплати', failed: 'Не пройшла', cod: 'При отриманні', refunded: 'Повернено' }[ps ?? 'pending']}
                </span>
              </Info>
            </div>
            {order.contact?.comment && (
              <p className="mt-4 rounded-lg bg-muted px-4 py-3 text-sm text-muted-foreground">💬 {order.contact.comment}</p>
            )}
          </div>
        </div>
      </section>

      {hits[0] && (
        <div className="py-14">
          <ProductListBlock blockType="productList" category={hits[0]} heading="Вам також сподобається" layout="slider" limit={8} linkLabel="Дивитися всі" />
        </div>
      )}
    </>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right text-heading tabular-nums">{children}</dd>
    </div>
  )
}

function Info({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="mb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{title}</h3>
      <p className="leading-relaxed text-heading">{children}</p>
    </div>
  )
}

export const metadata: Metadata = {
  title: 'Замовлення прийнято',
  robots: { index: false },
}
