// The bundle builder's set panel (desktop aside and phone sheet): slots with ×, the tier ladder, the full-set gift
// line, the hint, sums, the button and the gift row. A builder without a discount shows the way to free delivery
// instead of the ladder. Uses lib/bundles tiers, lib/currency formatUAH, providers/ShopSettings (the threshold).
'use client'

import { Check, ChevronRight, Gift, X } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

import { openCartDrawer } from '@/components/Cart/cartDrawer'
import { givesDiscount, nextTier, type BundleDef, type BundleTier } from '@/lib/bundles'

import { formatUAH } from '@/lib/currency'
import { useFreeShipping } from '@/providers/ShopSettings'
import { cn } from '@/utilities/cn'
import { sizedImage } from '@/utilities/sizedImage'

import { items, type Unit } from './bundleView'

/** The tiers as chips: reached ones filled, the next one outlined, the rest quiet. */
export function TierLadder({
  tiers,
  count,
  gift = false,
}: {
  tiers: BundleTier[]
  count: number
  gift?: boolean
}) {
  const next = nextTier(tiers, count)
  const last = tiers[tiers.length - 1]
  return (
    <ol
      className="grid gap-1.5"
      style={{ gridTemplateColumns: `repeat(${tiers.length}, minmax(0, 1fr))` }}
    >
      {tiers.map((t) => {
        const reached = count >= t.count
        const isNext = next?.count === t.count
        return (
          <li
            className={cn(
              'relative flex flex-col items-center rounded-lg border px-1 py-1.5 text-center transition-colors',
              // Reached: filled; the next goal: a dashed outline (a solid one read as «chosen» with nothing picked)
              reached
                ? 'border-primary bg-primary text-primary-foreground'
                : isNext
                  ? 'border-dashed border-primary/70 bg-primary/5 text-heading'
                  : 'border-border bg-muted/60 text-muted-foreground',
            )}
            key={t.count}
          >
            <span className="text-[11px] leading-4 whitespace-nowrap opacity-90">
              {t.count} {items(t.count)}
            </span>
            <b className="text-base leading-6 tabular-nums">−{t.percent}%</b>
            {gift && t === last && (
              <span
                className="absolute -top-2 -right-1.5 grid size-5 place-items-center rounded-full bg-sale text-white shadow-sm"
                title="+ подарунок"
              >
                <Gift aria-label="і подарунок" className="size-3" />
              </span>
            )}
          </li>
        )
      })}
    </ol>
  )
}

/** A set without a discount: how far the cart with this set is from free delivery (one height, nothing jumps). */
export function DeliveryLine({ sum }: { sum: number }) {
  const from = useFreeShipping()
  if (!from) return null
  const got = sum >= from
  return (
    <div className="grid gap-2 text-sm">
      <p className={got ? 'font-medium text-primary' : 'text-muted-foreground'}>
        {got ? (
          'Безкоштовно у відділення й поштомат ✓'
        ) : (
          <>
            До безкоштовної доставки{' '}
            <b className="font-semibold whitespace-nowrap text-heading tabular-nums">
              {formatUAH(from - sum)}
            </b>
          </>
        )}
      </p>
      <div aria-hidden className="h-2 overflow-hidden rounded-full bg-primary/15">
        <span
          className="block h-full rounded-full bg-primary transition-[width] duration-300"
          style={{ width: `${Math.min(100, Math.round((sum / from) * 100))}%` }}
        />
      </div>
    </div>
  )
}

/** «За N товарів — <gift> у подарунок»: the full-set gift under the ladder (✓ once reached; one line, no jump). */
export function TopGiftLine({
  gift,
  count,
  top,
}: {
  gift: NonNullable<BundleDef['gift']>
  count: number
  top: number
}) {
  const got = count >= top
  return (
    <p className="mt-2.5 flex items-center gap-2.5 text-xs leading-4">
      {gift.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          alt=""
          className="size-9 shrink-0 rounded-[calc(var(--radius)*0.6)] bg-muted object-cover"
          src={sizedImage(gift.image, 96)}
        />
      ) : (
        <span className="grid size-9 shrink-0 place-items-center rounded-[calc(var(--radius)*0.6)] bg-muted">
          <Gift aria-hidden className="size-4 text-sale" />
        </span>
      )}
      <span className="grid min-w-0">
        <span
          className={cn('truncate', got ? 'font-medium text-primary' : 'text-muted-foreground')}
        >
          {got ? 'Подарунок ваш ✓' : `Подарунок за ${top} ${items(top)}:`}
        </span>
        <span className="truncate font-medium text-heading">{gift.title}</span>
      </span>
    </p>
  )
}

/** The set: slots, ladder, hint, sums and the button (the desktop panel and the phone sheet). */
export function SetSummary(props: {
  def: BundleDef
  chosen: Unit[]
  count: number
  repeat: number
  percent: number
  sum: number
  discount: number
  total: number
  /** The goods in the cart together with this set */
  towardsDelivery: number
  hint: string
  cta: string
  ctaOff: boolean
  state: 'idle' | 'busy' | 'done'
  done: boolean
  editing: boolean
  existing: number | null
  /** «Зробити подарунком» (null: the shop doesn't offer it). */
  gift: {
    on: boolean
    wrap: { title: string; price: number } | null
    card: string
    hasWraps: boolean
    open: () => void
  } | null
  onAdd: () => void
  onRemove: (index: number) => void
  onStartOver: () => void
}) {
  const {
    def,
    chosen,
    count,
    percent,
    sum,
    discount,
    total,
    hint,
    cta,
    ctaOff,
    state,
    done,
    editing,
    existing,
  } = props
  const priced = givesDiscount(def.tiers)
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      {/* Room on the right in the phone sheet for its close button */}
      <div className="flex items-baseline justify-between gap-3 max-lg:pr-8">
        <h2 className="text-lg font-bold text-heading">
          {editing ? 'Змінюєте набір' : 'Ваш набір'}
        </h2>
        <span className="text-sm text-muted-foreground tabular-nums">
          {count} з {def.max}
        </span>
      </div>
      <ul
        className="grid gap-1.5"
        style={{ gridTemplateColumns: `repeat(${def.max}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: def.max }, (_, i) => {
          const p = chosen[i]
          return (
            <li className="aspect-square min-w-0" key={i}>
              {p ? (
                <button
                  aria-label={`Прибрати «${p.title}»`}
                  className="group relative block size-full overflow-hidden rounded-lg bg-muted ring-1 ring-primary"
                  onClick={() => props.onRemove(i)}
                  title={p.title}
                  type="button"
                >
                  {p.image && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img alt="" className="size-full object-cover" src={sizedImage(p.image, 256)} />
                  )}
                  <span className="absolute top-1 right-1 grid size-5 place-items-center rounded-full bg-card/90 text-heading shadow-sm transition-colors group-hover:bg-sale group-hover:text-white">
                    <X className="size-3" />
                  </span>
                </button>
              ) : (
                <span
                  aria-hidden
                  className="grid size-full place-items-center rounded-lg border-2 border-dashed border-muted-foreground/35 text-xs text-muted-foreground tabular-nums"
                >
                  {i + 1}
                </span>
              )}
            </li>
          )
        })}
      </ul>
      <div>
        {priced ? (
          <TierLadder count={count} gift={!!def.gift} tiers={def.tiers} />
        ) : (
          <DeliveryLine sum={props.towardsDelivery} />
        )}
        {def.gift && (
          <TopGiftLine count={count} gift={def.gift} top={def.tiers[def.tiers.length - 1].count} />
        )}
      </div>
      {/* The hint and one small line under it: the rule, or «у кошику — зібрати ще один / змінити» (same room) */}
      <div className="min-h-10 text-sm font-medium text-heading">
        <p aria-live="polite">{hint}</p>
        <p className="h-4 truncate text-xs leading-4 font-normal text-muted-foreground">
          {done ? (
            <>
              Набір у кошику ✓ ·{' '}
              <button
                className="font-medium text-primary hover:underline"
                onClick={props.onStartOver}
                type="button"
              >
                Зібрати ще один
              </button>
            </>
          ) : !editing && existing !== null ? (
            <>
              Такий набір уже в кошику ·{' '}
              <Link
                className="font-medium text-primary hover:underline"
                href={`/bundle/${def.slug}?edit=${existing}`}
              >
                змінити його
              </Link>
            </>
          ) : !priced ? (
            props.repeat > 1 ? (
              `Один товар — до ${props.repeat} шт.`
            ) : (
              'Кожен товар — один раз.'
            )
          ) : chosen.some((u) => u.p.locked) ? (
            'Товари, що вже зі знижкою, лишаються за своєю ціною.'
          ) : def.countCart || def.counted ? (
            'Товари поштучно в кошику теж додадуться.'
          ) : props.repeat > 1 ? (
            'Знижка на весь набір; рахуються всі штуки.'
          ) : (
            'Знижка на весь набір; рахуються різні товари.'
          )}
        </p>
      </div>
      <dl className="grid gap-1 border-t pt-3 text-sm tabular-nums">
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Товари</dt>
          <dd>{formatUAH(sum)}</dd>
        </div>
        {priced && (
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Знижка набору{percent ? ` −${percent}%` : ''}</dt>
            <dd className={discount ? 'font-semibold text-sale' : 'text-muted-foreground'}>
              {discount ? `−${formatUAH(discount)}` : '—'}
            </dd>
          </div>
        )}
        {/* Always there when the builder gives a gift, so reaching it moves nothing */}
        {def.gift && (
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Подарунок</dt>
            <dd
              className={
                count >= def.tiers[def.tiers.length - 1].count
                  ? 'text-heading'
                  : 'text-muted-foreground'
              }
            >
              {count >= def.tiers[def.tiers.length - 1].count ? `+${formatUAH(100)}` : '—'}
            </dd>
          </div>
        )}
        {/* Always there when packaging is offered, so choosing it moves nothing */}
        {props.gift?.hasWraps && (
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Пакування</dt>
            <dd className={props.gift.wrap ? 'text-heading' : 'text-muted-foreground'}>
              {props.gift.wrap ? `+${formatUAH(props.gift.wrap.price)}` : '—'}
            </dd>
          </div>
        )}
        <div className="mt-1 flex items-baseline justify-between">
          <dt className="font-semibold text-heading">Разом</dt>
          <dd className="text-xl font-bold text-heading">{formatUAH(total)}</dd>
        </div>
      </dl>
      {/* One h-12 button in every state, so the panel keeps its height */}
      {done ? (
        <button
          data-floating-avoid=""
          className="flex h-12 items-center justify-center gap-2 rounded-lg border-2 border-primary font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
          onClick={openCartDrawer}
          type="button"
        >
          <Check className="size-5" /> До кошика
        </button>
      ) : (
        <button
          data-floating-avoid=""
          className="h-12 rounded-(--btn-radius) bg-primary px-4 font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-60 disabled:hover:bg-primary"
          disabled={ctaOff}
          onClick={props.onAdd}
          type="button"
        >
          {state === 'done' && editing ? 'Зміни збережено ✓' : cta}
        </button>
      )}
      {props.gift ? (
        <GiftRow {...props.gift} />
      ) : priced ? (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <Gift aria-hidden className="size-4 shrink-0" />
          Знижка вже в ціні кошика й замовлення.
        </p>
      ) : null}
    </div>
  )
}

/** The gift row under the button: one height whether the set is a gift or not. */
function GiftRow({
  on,
  wrap,
  card,
  hasWraps,
  open,
}: NonNullable<Parameters<typeof SetSummary>[0]['gift']>) {
  const what = on
    ? [wrap?.title, card ? 'листівка' : ''].filter(Boolean).join(' + ') ||
      'без пакування й листівки'
    : hasWraps
      ? 'пакування й листівка'
      : 'листівка з побажанням'
  return (
    <button
      className={cn(
        'flex h-12 w-full min-w-0 items-center gap-3 rounded-lg border px-3 text-left transition-colors',
        on
          ? 'border-primary/50 bg-primary/5 hover:bg-primary/10'
          : 'border-dashed border-muted-foreground/40 hover:border-primary hover:bg-primary/5',
      )}
      onClick={open}
      type="button"
    >
      <Gift aria-hidden className="size-5 shrink-0 text-primary" />
      <span className="flex min-w-0 flex-1 flex-col leading-tight">
        <span className="text-sm font-semibold text-heading">
          {on ? 'Це подарунок' : 'Зробити подарунком'}
        </span>
        <span className="truncate text-xs text-muted-foreground">{what}</span>
      </span>
      <span className="flex shrink-0 items-center gap-0.5 text-xs font-medium text-primary">
        {/* The word only in the phone sheet: the desktop panel needs the room for what was chosen */}
        <span className="lg:sr-only">{on ? 'Змінити' : 'Обрати'}</span>
        <ChevronRight aria-hidden className="size-3.5" />
      </span>
    </button>
  )
}
