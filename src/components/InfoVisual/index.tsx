// Drawn pictures for the info pages, instead of stock photos that have nothing to do with the text: «delivery» (a
// parcel with its waybill label and the tracking steps), «payment» (a card, Apple Pay / Google Pay, cash on delivery
// and the fiscal receipt) and «chat» (a talk with the shop's manager, Telegram / Viber / phone). Picked per block
// in the admin: field «Ілюстрація замість фото» (blocks/shared/infoVisual) on «Фото з перевагами», «Фото й текст»
// and «Контакти». Also «partner» (an official partner certificate with its seal and the way factory → shop → you)
// and «range» (real products of the first three sections, lib/infoVisual.server — an async server part), «factory»
// (two plants on a city plan, names in «…» from the block's text, and the stages), «quality» (a batch's control
// sheet with its stamp), «brands» (the catalogue's brand logos under the maker's name from the heading) and «sprout»
// (a grain before and after sprouting, «до ×N» read from the block's text, what grows, a patent seal).
// Fills its frame (absolute inset-0); everything is sized in em from a font size of the frame's smaller side
// (container query units), so the drawing scales as one piece from a phone to a wide column. Decorative: one
// role="img" label. The drawings: ./ShopVisuals (delivery, payment, chat), ./MakerVisuals (partner, factory, quality, sprout),
// ./DataVisuals (range, brands: the shop's data), ./kit
// (card, chip). Uses the theme's colour tokens.
import React from 'react'

import { cn } from '@/utilities/cn'
import { isInfoVisual, type InfoVisualKind } from '@/blocks/shared/infoVisual'

import { Brands, Range } from './DataVisuals'
import { Factory, Partner, Quality, Sprout } from './MakerVisuals'
import { Chat, Delivery, Payment } from './ShopVisuals'

export { isInfoVisual }

const LABELS: Record<InfoVisualKind, string> = {
  delivery: 'Посилка з накладною і відстеженням',
  payment: 'Оплата карткою, Apple Pay, Google Pay або при отриманні',
  chat: 'Розмова з менеджером магазину',
  partner: 'Офіційний партнер: від заводу до покупця без посередників',
  range: 'Товари з розділів магазину',
  factory: 'Власні заводи й етапи виробництва',
  quality: 'Контроль якості кожної партії',
  brands: 'Бренди виробника',
  sprout: 'Пророщене зерно: у рази більше корисних речовин, технологія захищена патентом',
}

/** `title`: the block's heading — «partner» reads the shop and the brand from it («BioHarmony — офіційний партнер CHOICE»). */
// `text`: the block's text — «factory» takes the factory names in «…» from it, «sprout» the «до N раз».
export function InfoVisual({
  kind,
  className,
  title,
  text,
}: {
  kind: InfoVisualKind
  className?: string
  title?: string | null
  text?: string | null
}) {
  return (
    <div
      aria-label={LABELS[kind]}
      className={cn(
        'absolute inset-0 grid place-items-center overflow-hidden bg-[radial-gradient(120%_90%_at_85%_10%,color-mix(in_oklab,var(--primary)_14%,transparent),transparent_60%),linear-gradient(160deg,var(--muted),var(--secondary))] @container-size',
        className,
      )}
      role="img"
    >
      <div
        aria-hidden
        className="relative h-[86cqmin] w-[116cqmin] max-w-[94cqw] text-[3.1cqmin] text-heading select-none"
      >
        {kind === 'delivery' && <Delivery />}
        {kind === 'payment' && <Payment />}
        {kind === 'chat' && <Chat />}
        {kind === 'partner' && <Partner title={title} />}
        {kind === 'range' && <Range />}
        {kind === 'factory' && <Factory text={text} />}
        {kind === 'quality' && <Quality />}
        {kind === 'brands' && <Brands title={title} />}
        {kind === 'sprout' && <Sprout text={text} />}
      </div>
    </div>
  )
}
