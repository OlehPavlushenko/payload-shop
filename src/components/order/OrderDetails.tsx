// One order's details for the buyer (server component), shared by the thank-you page and the account's order page:
// the lines as ordered (photo, name, options, quantity × price), totals (goods, promo code, delivery, total), then
// delivery with the ТТН and a tracking link once it's sent, the recipient, payment with its status, the stage, and
// the buyer's comment. Uses lib/checkout/options, formatUAH, next/image, next/link.
import { discountRows } from '@/lib/discounts/orderLines'
import Image from 'next/image'
import Link from 'next/link'
import React from 'react'

import { PAYMENTS, stageLabel, type PaymentType } from '@/lib/checkout/options'
import type { OrderLine } from '@/lib/checkout/placeOrder.server'
import { formatUAH } from '@/lib/currency'
import type { Order } from '@/payload-types'

export const PAY_LABEL: Record<string, string> = {
  paid: 'Оплачено',
  pending: 'Очікує оплати',
  failed: 'Оплата не пройшла',
  cod: 'При отриманні',
  partiallyRefunded: 'Частково повернуто',
  refunded: 'Гроші повернуто',
}

export const trackLink = (o: Pick<Order, 'delivery'>) =>
  o.delivery?.waybill && o.delivery.carrier === 'np' ? `https://novaposhta.ua/tracking/?cargo_number=${encodeURIComponent(o.delivery.waybill)}` : null

export function OrderDetails({ order, title = 'Ваше замовлення' }: { order: Order; title?: string }) {
  const lines = (order.lines ?? []) as OrderLine[]
  const type = (order.payment?.type ?? 'cod') as PaymentType
  const track = trackLink(order)
  return (
    <div className="rounded-[var(--radius)] bg-card p-5 shadow-sm md:p-8">
      <h2 className="mb-4 text-lg font-bold text-heading">{title}</h2>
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
                {l.gift ? 'Подарунок · ' : ''}
                {l.quantity} × {formatUAH(l.price)}
              </span>
              {(l.discounts ?? []).filter((d) => d.class === 'product' && d.amount > 0).map((d) => (
                <span className="block text-xs text-sale" key={d.id}>
                  {d.title} −{formatUAH(d.amount)}
                </span>
              ))}
            </span>
            <span className="text-sm font-semibold text-heading tabular-nums">{formatUAH(l.price * l.quantity)}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-4 flex flex-col gap-2 text-sm">
        <Row label="Товари">{formatUAH(order.totals?.subtotal ?? 0)}</Row>
        {discountRows(order.totals).map((r, i) => (
          <Row key={i} label={r.label}>
            <span className="font-semibold text-sale">−{formatUAH(r.amount)}</span>
          </Row>
        ))}
        {(order.totals?.bonusSpent ?? 0) > 0 && (
          <Row label="Оплачено бонусами">
            <span className="font-semibold text-sale">−{formatUAH(order.totals!.bonusSpent!)}</span>
          </Row>
        )}
        {(order.totals?.giftCard ?? 0) > 0 && (
          <Row label={`Подарунковий сертифікат ${order.totals?.giftCardCode ?? ''}`}>
            <span className="font-semibold text-sale">−{formatUAH(order.totals!.giftCard!)}</span>
          </Row>
        )}
        <Row label="Доставка">{order.delivery?.free ? 'Безкоштовно' : 'За тарифами перевізника'}</Row>
        <div className="mt-1 flex items-baseline justify-between border-t border-border pt-3">
          <dt className="font-bold text-heading">Разом</dt>
          <dd className="text-xl font-bold text-heading tabular-nums">{formatUAH(order.amount ?? 0)}</dd>
        </div>
        {(order.totals?.bonusEarned ?? 0) > 0 && (
          <p className="text-right text-xs text-muted-foreground">
            <b className="text-primary">+{Math.round(order.totals!.bonusEarned! / 100)} бонусів</b> — стануть доступні, коли отримаєте замовлення
          </p>
        )}
      </dl>

      <div className="mt-6 grid gap-5 border-t border-border pt-5 text-sm md:grid-cols-3">
        <Info title="Доставка">
          {order.delivery?.summary}
          {order.delivery?.waybill && (
            <>
              <br />
              ТТН <b className="tabular-nums">{order.delivery.waybill}</b>
              {track && (
                <>
                  {' · '}
                  <a className="text-primary underline underline-offset-2" href={track} rel="noreferrer" target="_blank">
                    відстежити
                  </a>
                </>
              )}
            </>
          )}
        </Info>
        <Info title="Отримувач">
          {order.contact?.fullName}
          <br />
          <span className="tabular-nums">{order.contact?.phone}</span>
        </Info>
        <Info title="Оплата">
          {PAYMENTS[type]?.label}
          <br />
          <span className="text-muted-foreground">
            {PAY_LABEL[order.paymentStatus ?? 'pending']} · {stageLabel(order.status)}
          </span>
          {order.payment?.receiptUrl && (
            <>
              <br />
              <a className="text-primary underline underline-offset-2" href={order.payment.receiptUrl} rel="noreferrer" target="_blank">
                Фіскальний чек
              </a>
            </>
          )}
        </Info>
      </div>
      {order.contact?.comment && <p className="mt-4 rounded-lg bg-muted px-4 py-3 text-sm text-muted-foreground">💬 {order.contact.comment}</p>}
      {order.contact?.giftNote && <p className="mt-4 rounded-lg bg-muted px-4 py-3 text-sm whitespace-pre-line text-muted-foreground">{order.contact.giftNote}</p>}
    </div>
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
