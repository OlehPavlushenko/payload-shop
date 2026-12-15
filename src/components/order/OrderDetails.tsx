// One order's details for the buyer (server component), shared by the thank-you page and the account's order page.
// The goods come from lib/orders/composition: each set («Збери свій набір», «Купують разом») as one card with its
// saving once, the gift packaging and card inside it; then the other goods — final price with the price before
// discounts struck, badges for Підписка / Подарунок / Більше — вигідніше / a product discount. Then totals (one row
// per discount), delivery with the ТТН and a tracking link, the recipient, payment with its status, the stage, the
// buyer's comment. Uses lib/checkout/options, lib/orders/composition, formatUAH, next/image, next/link, lucide icons.
import { ChevronRight, Gift, Layers, Repeat } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import React from 'react'

import { PAYMENTS, stageLabel, type PaymentType } from '@/lib/checkout/options'
import { formatUAH } from '@/lib/currency'
import {
  orderComposition,
  subSummary,
  type Badge,
  type CompGroup,
  type CompLine,
  type SubInfo,
} from '@/lib/orders/composition'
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
  o.delivery?.waybill && o.delivery.carrier === 'np'
    ? `https://novaposhta.ua/tracking/${encodeURIComponent(o.delivery.waybill)}`
    : null

const goodsWord = (n: number) =>
  n % 10 === 1 && n % 100 !== 11
    ? 'товар'
    : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100)
      ? 'товари'
      : 'товарів'

export function OrderDetails({
  order,
  title = 'Ваше замовлення',
  subs,
}: {
  order: Order
  title?: string
  subs?: SubInfo[]
}) {
  const comp = orderComposition(order, { subs })
  const type = (order.payment?.type ?? 'cod') as PaymentType
  const track = trackLink(order)
  // The gift note is drawn inside its set; a gift set without a set discount keeps the plain note
  const noteShown = comp.groups.some((g) => g.wrap || g.card)
  return (
    <div className="rounded-(--radius) bg-card p-5 shadow-sm md:p-8">
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-bold text-heading">{title}</h2>
        <span className="text-sm text-muted-foreground tabular-nums">
          {comp.count} {goodsWord(comp.count)}
        </span>
      </div>

      <div className="flex flex-col gap-4">
        {comp.groups.map((g, i) =>
          g.kind === 'set' ? (
            <SetCard group={g} key={i} />
          ) : g.kind === 'subscription' ? (
            <SubCard group={g} key={i} />
          ) : (
            <Items group={g} key={i} titled={comp.groups.length > 1} />
          ),
        )}
      </div>

      <dl className="mt-5 flex flex-col gap-2 border-t border-border pt-4 text-sm">
        <Row label="Товари">{formatUAH(order.totals?.subtotal ?? 0)}</Row>
        {comp.rows.map((r, i) => (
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
        <Row label="Доставка">
          {order.delivery?.free ? 'Безкоштовно' : 'За тарифами перевізника'}
        </Row>
        <div className="mt-1 flex items-baseline justify-between border-t border-border pt-3">
          <dt className="font-bold text-heading">Разом</dt>
          <dd className="text-xl font-bold text-heading tabular-nums">
            {formatUAH(order.amount ?? 0)}
          </dd>
        </div>
        {(order.totals?.bonusEarned ?? 0) > 0 && (
          <p className="text-right text-xs text-muted-foreground">
            <b className="text-primary">+{Math.round(order.totals!.bonusEarned! / 100)} бонусів</b>{' '}
            — стануть доступні, коли отримаєте замовлення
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
                  <a
                    className="text-primary underline underline-offset-2"
                    href={track}
                    rel="noreferrer"
                    target="_blank"
                  >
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
              <a
                className="text-primary underline underline-offset-2"
                href={order.payment.receiptUrl}
                rel="noreferrer"
                target="_blank"
              >
                Фіскальний чек
              </a>
            </>
          )}
        </Info>
      </div>
      {order.contact?.comment && (
        <p className="mt-4 rounded-lg bg-muted px-4 py-3 text-sm text-muted-foreground">
          💬 {order.contact.comment}
        </p>
      )}
      {!noteShown && order.contact?.giftNote && (
        <p className="mt-4 rounded-lg bg-muted px-4 py-3 text-sm whitespace-pre-line text-muted-foreground">
          {order.contact.giftNote}
        </p>
      )}
    </div>
  )
}

/** A set as one card: its name, how many goods and the percent, the saving once; its lines; the gift packaging. */
function SetCard({ group }: { group: CompGroup }) {
  const pieces = group.lines.reduce((n, l) => n + l.quantity, 0)
  return (
    <section className="overflow-hidden rounded-xl border border-border">
      <header className="flex items-center gap-3 bg-secondary/60 px-4 py-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-card text-primary">
          <Layers aria-hidden className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <b className="block text-sm leading-snug text-heading">{group.title}</b>
          <span className="text-xs text-muted-foreground">
            {pieces} {goodsWord(pieces)}
            {group.percent ? ` · −${group.percent}% на набір` : ''}
          </span>
        </span>
        {group.saving > 0 && (
          <span className="shrink-0 text-right">
            <b className="block text-sm text-sale tabular-nums">−{formatUAH(group.saving)}</b>
            <span className="text-xs text-muted-foreground">економія</span>
          </span>
        )}
      </header>
      <ul className="divide-y divide-border px-4">
        {group.lines.map((l) => (
          <Line compact key={l.index} line={l} />
        ))}
      </ul>
      {(group.wrap || group.card) && (
        <footer className="flex gap-3 border-t border-border bg-secondary/30 px-4 py-3 text-sm">
          <Gift aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />
          <span className="min-w-0 flex-1 leading-relaxed">
            <b className="text-heading">Подарунком</b>
            {group.wrap && (
              <span className="block text-muted-foreground">
                Пакування: {group.wrap.title} ·{' '}
                <span className="tabular-nums">{formatUAH(group.wrap.final)}</span>
              </span>
            )}
            {group.card && (
              <span className="block text-muted-foreground italic">Листівка: «{group.card}»</span>
            )}
          </span>
        </footer>
      )}
    </section>
  )
}

/** A subscription as its own card: how often, its state, what it means for this order, the saving, the link to manage it. */
function SubCard({ group }: { group: CompGroup }) {
  const sum = subSummary(group)
  const gone = group.sub?.status === 'cancelled'
  return (
    <section className="overflow-hidden rounded-xl border border-primary/25">
      <header className="flex items-start gap-3 bg-primary/5 px-4 py-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-card text-primary">
          <Repeat aria-hidden className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <b className="text-sm leading-snug text-heading">{sum.title}</b>
            {sum.status && (
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] leading-4 font-semibold ${gone ? 'bg-sale/10 text-sale' : 'bg-primary/10 text-primary'}`}
              >
                {sum.status}
              </span>
            )}
          </span>
          <span className="mt-0.5 block text-xs leading-relaxed text-pretty text-muted-foreground">
            {sum.note}
          </span>
        </span>
        {group.saving > 0 && (
          <span className="shrink-0 text-right">
            <b className="block text-sm text-sale tabular-nums">−{formatUAH(group.saving)}</b>
            <span className="text-xs whitespace-nowrap text-muted-foreground">
              {group.percent ? `−${group.percent}% за підписку` : 'знижка'}
            </span>
          </span>
        )}
      </header>
      <ul className="divide-y divide-border px-4">
        {group.lines.map((l) => (
          <Line compact key={l.index} line={l} />
        ))}
      </ul>
      {group.sub?.href && (
        <Link
          className="flex items-center justify-between gap-2 border-t border-border px-4 py-3 text-sm font-medium text-primary hover:bg-primary/5"
          href={group.sub.href}
        >
          {gone ? 'Деталі підписки' : 'Керувати підпискою: перенести, пропустити, змінити'}
          <ChevronRight aria-hidden className="size-4 shrink-0" />
        </Link>
      )}
    </section>
  )
}

function Items({ group, titled }: { group: CompGroup; titled: boolean }) {
  return (
    <section>
      {titled && (
        <h3 className="mb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          {group.title}
        </h3>
      )}
      <ul className="divide-y divide-border border-y border-border">
        {group.lines.map((l) => (
          <Line key={l.index} line={l} />
        ))}
      </ul>
    </section>
  )
}

function Line({ line: l, compact = false }: { line: CompLine; compact?: boolean }) {
  const name = l.slug ? (
    <Link
      className="line-clamp-2 font-medium text-heading hover:text-primary"
      href={`/products/${l.slug}`}
    >
      {l.title}
    </Link>
  ) : (
    <span className="line-clamp-2 font-medium text-heading">{l.title}</span>
  )
  return (
    <li className={`flex items-center gap-3 md:gap-4 ${compact ? 'py-2.5' : 'py-3'}`}>
      <span
        className={`relative shrink-0 overflow-hidden rounded-[10px] bg-secondary ${compact ? 'size-12' : 'size-14 md:size-16'}`}
      >
        {l.image && <Image alt="" className="object-cover" fill sizes="64px" src={l.image} />}
      </span>
      <span className="min-w-0 flex-1 text-sm">
        {name}
        {l.options && <span className="block text-xs text-muted-foreground">{l.options}</span>}
        <span className="block text-xs text-muted-foreground tabular-nums">
          {l.quantity} × {formatUAH(l.price)}
        </span>
        {l.badges.length > 0 && (
          <span className="mt-1 flex flex-wrap gap-1">
            {l.badges.map((b, i) => (
              <BadgePill badge={b} key={i} />
            ))}
          </span>
        )}
      </span>
      <span className="shrink-0 text-right text-sm tabular-nums">
        {l.final < l.gross && (
          <s className="block text-xs text-muted-foreground">{formatUAH(l.gross)}</s>
        )}
        <b className={`font-semibold ${l.final < l.gross ? 'text-sale' : 'text-heading'}`}>
          {formatUAH(l.final)}
        </b>
      </span>
    </li>
  )
}

const TONES: Record<Badge['tone'], string> = {
  sub: 'bg-primary/10 text-primary',
  gift: 'bg-sale/10 text-sale',
  volume: 'bg-secondary text-heading',
  sale: 'bg-sale/10 text-sale',
}

function BadgePill({ badge: b }: { badge: Badge }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] leading-4 font-medium ${TONES[b.tone]}`}
    >
      {b.tone === 'sub' && <Repeat aria-hidden className="size-3" />}
      {b.tone === 'gift' && <Gift aria-hidden className="size-3" />}
      {b.label}
      {b.amount ? <span className="tabular-nums">−{formatUAH(b.amount)}</span> : null}
    </span>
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
      <h3 className="mb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {title}
      </h3>
      <p className="leading-relaxed text-heading">{children}</p>
    </div>
  )
}
