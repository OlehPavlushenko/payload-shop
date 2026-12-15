// «Зробити набір подарунком» window of the bundle builder (components/bundles/BundleBuilder): the packaging as
// choice cards («Без пакування» + the shop's packaging products with photo and price; a sold-out one is greyed with
// the reason) and the card text with a counter (lib/bundles CARD_MAX). «Готово» hands { wrap, card } back,
// «Не дарувати» drops the gift. The textarea has a fixed height and the counter its own line, so typing moves nothing.
// Uses ui/dialog, ui/textarea, lib/bundles (cleanCard), lib/currency.
'use client'

import { Check, Gift, PackageOpen } from 'lucide-react'
import React, { useState } from 'react'

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { CARD_MAX, cleanCard, type BundleGift } from '@/lib/bundles'
import type { GiftOffer } from '@/lib/bundles.server'
import { formatUAH } from '@/lib/currency'
import { cn } from '@/utilities/cn'
import { sizedImage } from '@/utilities/sizedImage'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  offer: GiftOffer
  gift: BundleGift | null
  onSave: (gift: BundleGift | null) => void
}

export function GiftDialog({ open, onOpenChange, offer, gift, onSave }: Props) {
  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="max-h-[92dvh] max-w-[min(480px,calc(100%-2rem))] gap-0 overflow-y-auto p-5 sm:p-6">
        {/* A fresh form each time it opens (the choice as it is now) */}
        {open && <GiftForm gift={gift} offer={offer} onSave={onSave} />}
      </DialogContent>
    </Dialog>
  )
}

function GiftForm({ offer, gift, onSave }: Omit<Props, 'open' | 'onOpenChange'>) {
  const [wrap, setWrap] = useState<number | null>(
    gift?.wrap && offer.wraps.some((w) => w.id === gift.wrap && w.inStock) ? gift.wrap : null,
  )
  const [card, setCard] = useState(gift?.card ?? '')
  const choices = [
    {
      id: null,
      title: 'Без пакування',
      price: 0,
      image: null,
      inStock: true,
      text: 'Звичайна коробка доставки',
    },
    ...offer.wraps,
  ]

  return (
    <div className="grid gap-5">
      <div className="flex items-start gap-3 pr-6">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
          <Gift aria-hidden className="size-5" />
        </span>
        <div className="grid gap-1">
          <DialogTitle className="font-heading text-xl leading-tight text-heading">
            Зробити набір подарунком
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            {offer.wraps.length
              ? 'Оберіть пакування й напишіть кілька теплих слів — ми вкладемо листівку.'
              : 'Напишіть кілька теплих слів — ми вкладемо листівку в посилку.'}
          </DialogDescription>
        </div>
      </div>

      {offer.wraps.length > 0 && (
        <fieldset className="grid gap-2">
          <legend className="mb-2 text-sm font-semibold text-heading">Пакування</legend>
          {choices.map((w) => {
            const on = wrap === w.id
            return (
              <label
                className={cn(
                  'flex min-h-16 cursor-pointer items-center gap-3 rounded-(--radius) border p-2.5 transition-colors has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50',
                  on
                    ? 'border-primary bg-primary/5 shadow-[inset_0_0_0_1px_var(--color-primary)]'
                    : 'hover:border-primary/50',
                  !w.inStock && 'cursor-not-allowed opacity-55 hover:border-border',
                )}
                key={w.id ?? 'none'}
              >
                <input
                  checked={on}
                  className="sr-only"
                  disabled={!w.inStock}
                  name="wrap"
                  onChange={() => setWrap(w.id)}
                  type="radio"
                />
                <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-[calc(var(--radius)*0.8)] bg-muted text-muted-foreground">
                  {w.image ? (
                    // The drawings sit small on a wide backdrop: zoom in for a 44 px tile
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      alt=""
                      className="size-full scale-[1.7] object-cover"
                      src={sizedImage(w.image, 256)}
                    />
                  ) : (
                    <PackageOpen aria-hidden className="size-5" />
                  )}
                </span>
                {/* Title, then the price and a short text on one line (phones: the price alone) */}
                <span className="flex min-w-0 flex-1 flex-col gap-0.5 leading-tight">
                  <span className="truncate text-sm font-medium text-heading">{w.title}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    <b className="font-semibold text-heading tabular-nums">
                      {!w.inStock
                        ? 'Немає в наявності'
                        : w.price
                          ? `+${formatUAH(w.price)}`
                          : '0 ₴'}
                    </b>
                    {w.inStock && w.text && <span className="max-sm:hidden"> · {w.text}</span>}
                  </span>
                </span>
                <span
                  className={cn(
                    'grid size-5 shrink-0 place-items-center rounded-full border',
                    on
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-muted-foreground/40',
                  )}
                >
                  {on && <Check aria-hidden className="size-3" strokeWidth={3} />}
                </span>
              </label>
            )
          })}
        </fieldset>
      )}

      {offer.card && (
        <div className="grid gap-2">
          <label className="grid text-sm font-semibold text-heading" htmlFor="gift-card">
            Текст листівки
            <span className="text-xs font-normal text-muted-foreground">
              Безкоштовно, необовʼязково
            </span>
          </label>
          <Textarea
            className="h-36 resize-none field-sizing-fixed sm:h-28"
            id="gift-card"
            maxLength={CARD_MAX}
            onChange={(e) => setCard(e.target.value.slice(0, CARD_MAX))}
            placeholder="Напр.: З днем народження! Бережи себе ❤"
            value={card}
          />
          <p className="flex justify-between gap-3 text-xs text-muted-foreground">
            <span>Ціни в листівці немає.</span>
            <span className="tabular-nums">
              {card.length}/{CARD_MAX}
            </span>
          </p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <button
          className="h-12 rounded-(--radius) border font-medium text-heading transition-colors hover:border-heading/50"
          onClick={() => onSave(null)}
          type="button"
        >
          {gift ? 'Не дарувати' : 'Скасувати'}
        </button>
        <button
          className="h-12 rounded-(--radius) bg-primary font-semibold text-primary-foreground transition-colors hover:bg-primary-hover"
          onClick={() => onSave({ wrap, card: cleanCard(card) })}
          type="button"
        >
          Готово
        </button>
      </div>
    </div>
  )
}
