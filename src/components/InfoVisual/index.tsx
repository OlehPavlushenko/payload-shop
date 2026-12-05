// Drawn pictures for the info pages, instead of stock photos that have nothing to do with the text: «delivery» (a
// parcel with its waybill label and the tracking steps), «payment» (a card, Apple Pay / Google Pay, cash on delivery
// and the fiscal receipt) and «chat» (a talk with the shop's manager, Telegram / Viber / phone). Picked per block
// in the admin: field «Ілюстрація замість фото» (blocks/shared/infoVisual) on «Фото з перевагами», «Фото й текст»
// and «Контакти». Also «partner» (an official partner certificate with its seal and the way factory → shop → you)
// and «range» (real products of the first three sections, lib/infoVisual.server — an async server part).
// Fills its frame (absolute inset-0); everything is sized in em from a font size of the frame's smaller side
// (container query units), so the drawing scales as one piece from a phone to a wide column. Decorative: one
// role="img" label. Uses lucide-react icons and the theme's colour tokens.
import { ArrowRight, BadgeCheck, Check, CreditCard, Factory, Heart, MapPin, MessageCircle, Package, Phone, Receipt, Send, Store, Truck } from 'lucide-react'
import React from 'react'

import { loadRange } from '@/lib/infoVisual.server'
import { cn } from '@/utilities/cn'
import { sizedImage } from '@/utilities/sizedImage'
import { isInfoVisual, type InfoVisualKind } from '@/blocks/shared/infoVisual'

export { isInfoVisual }

const LABELS: Record<InfoVisualKind, string> = {
  delivery: 'Посилка з накладною і відстеженням',
  payment: 'Оплата карткою, Apple Pay, Google Pay або при отриманні',
  chat: 'Розмова з менеджером магазину',
  partner: 'Офіційний партнер: від заводу до покупця без посередників',
  range: 'Товари з розділів магазину',
}

/** `title`: the block's heading — «partner» reads the shop and the brand from it («BioHarmony — офіційний партнер CHOICE»). */
export function InfoVisual({ kind, className, title }: { kind: InfoVisualKind; className?: string; title?: string | null }) {
  return (
    <div
      aria-label={LABELS[kind]}
      className={cn(
        'absolute inset-0 grid place-items-center overflow-hidden bg-[radial-gradient(120%_90%_at_85%_10%,color-mix(in_oklab,var(--primary)_14%,transparent),transparent_60%),linear-gradient(160deg,#eef0e6,#e4e9da)] [container-type:size]',
        className,
      )}
      role="img"
    >
      <div aria-hidden className="relative h-[86cqmin] w-[116cqmin] max-w-[94cqw] text-[3.1cqmin] text-heading select-none">
        {kind === 'delivery' && <Delivery />}
        {kind === 'payment' && <Payment />}
        {kind === 'chat' && <Chat />}
        {kind === 'partner' && <Partner title={title} />}
        {kind === 'range' && <Range />}
      </div>
    </div>
  )
}

const card = 'rounded-[1.1em] bg-card shadow-[0_1.2em_2.6em_-1.2em_rgb(31_51_32/0.35)]'
const chip = 'inline-flex items-center gap-[0.45em] rounded-full bg-card px-[0.9em] py-[0.45em] font-semibold shadow-[0_0.6em_1.4em_-0.7em_rgb(31_51_32/0.35)]'

function Delivery() {
  const steps = [
    { t: 'Прийнято', done: true },
    { t: 'В дорозі', done: true },
    { t: 'У відділенні', done: false },
  ]
  return (
    <>
      {/* The route behind: from the shop to the branch */}
      <svg className="absolute inset-0 size-full text-primary/45" fill="none" preserveAspectRatio="none" viewBox="0 0 100 100">
        <path d="M8 88 C 30 70, 22 40, 50 42 S 78 18, 92 10" stroke="currentColor" strokeDasharray="1.6 2.2" strokeLinecap="round" strokeWidth="0.7" vectorEffect="non-scaling-stroke" />
      </svg>
      <span className="absolute bottom-[4%] left-[2%] grid size-[2.6em] place-items-center rounded-full bg-primary text-primary-foreground shadow-lg">
        <Truck className="size-[1.3em]" />
      </span>
      <span className="absolute top-[1%] right-[3%] grid size-[2.6em] place-items-center rounded-full bg-card text-primary shadow-lg">
        <MapPin className="size-[1.3em]" />
      </span>

      {/* The parcel */}
      <div className="absolute top-[14%] left-[16%] h-[58%] w-[52%] -rotate-[4deg] rounded-[0.9em] bg-[linear-gradient(150deg,#dcc4a0,#c9ab7f)] shadow-[0_1.6em_3em_-1.4em_rgb(60_40_10/0.55)]">
        <span className="absolute inset-y-0 left-[42%] w-[16%] bg-[#e9d9bd]/70" />
        <span className="absolute top-[12%] left-[8%] flex items-center gap-[0.35em] text-[0.8em] font-bold tracking-[0.08em] text-[#7a5a2e] uppercase">
          <Package className="size-[1.3em]" /> BioHarmony
        </span>
        {/* Its waybill label */}
        <div className="absolute right-[7%] bottom-[10%] w-[62%] rotate-[3deg] rounded-[0.5em] bg-white p-[0.8em] shadow-md">
          <p className="text-[0.62em] font-semibold tracking-[0.1em] text-muted-foreground uppercase">Експрес-накладна</p>
          <p className="mt-[0.15em] font-mono text-[0.95em] font-bold tracking-[0.04em]">20 4501 2345 6789</p>
          <div className="mt-[0.5em] grid gap-[0.3em] text-[0.7em] leading-tight">
            <p>
              <span className="text-muted-foreground">Куди:</span> Київ, відділення №12
            </p>
            <p>
              <span className="text-muted-foreground">Одержувач:</span> Олена К.
            </p>
          </div>
          {/* A barcode */}
          <div className="mt-[0.55em] flex h-[1.4em] items-stretch gap-[0.12em]">
            {[2, 1, 3, 1, 1, 2, 1, 3, 2, 1, 1, 2, 3, 1, 2, 1, 1, 3, 1, 2].map((w, i) => (
              <span className="bg-heading" key={i} style={{ width: `${w * 0.12}em` }} />
            ))}
          </div>
        </div>
      </div>

      {/* Tracking */}
      <div className={cn(card, 'absolute right-[2%] bottom-[8%] w-[44%] p-[1em]')}>
        <p className="text-[0.75em] font-semibold tracking-[0.08em] text-muted-foreground uppercase">Відстеження</p>
        <ol className="mt-[0.7em] grid gap-[0.65em]">
          {steps.map((s, i) => (
            <li className="flex items-center gap-[0.6em] text-[0.9em]" key={s.t}>
              <span
                className={cn(
                  'grid size-[1.5em] shrink-0 place-items-center rounded-full',
                  s.done ? 'bg-primary text-primary-foreground' : 'border-[0.15em] border-primary bg-card',
                )}
              >
                {s.done ? <Check className="size-[0.9em]" strokeWidth={3} /> : <span className="size-[0.5em] animate-pulse rounded-full bg-primary motion-reduce:animate-none" />}
              </span>
              <span className={cn(i === steps.length - 1 ? 'font-semibold' : 'text-muted-foreground')}>{s.t}</span>
            </li>
          ))}
        </ol>
      </div>

      <span className={cn(chip, 'absolute top-[2%] left-[8%] text-[0.85em]')}>
        <Send className="size-[1.1em] text-primary" /> ТТН у Telegram
      </span>
    </>
  )
}

function Payment() {
  return (
    <>
      {/* The card */}
      <div className="absolute top-[10%] left-[6%] aspect-[1.586] w-[58%] -rotate-[7deg] overflow-hidden rounded-[1.1em] bg-[linear-gradient(135deg,#4a8a42,#2f6a2a)] p-[1.1em] text-white shadow-[0_1.8em_3.2em_-1.4em_rgb(31_51_32/0.6)]">
        <span className="absolute -top-[30%] -right-[18%] size-[70%] rounded-full bg-white/10" />
        <span className="absolute -bottom-[40%] -left-[10%] size-[60%] rounded-full bg-white/8" />
        <div className="relative flex items-center justify-between">
          <span className="text-[0.85em] font-semibold">BioHarmony</span>
          <CreditCard className="size-[1.4em] opacity-80" />
        </div>
        <span className="relative mt-[1.1em] block h-[1.5em] w-[2.1em] rounded-[0.3em] bg-[linear-gradient(135deg,#f3d58a,#c9a24a)]" />
        <p className="relative mt-[0.9em] font-mono text-[1.1em] tracking-[0.14em]">•••• •••• •••• 4821</p>
        <div className="relative mt-[0.5em] flex items-end justify-between text-[0.7em] opacity-85">
          <span>OLENA K.</span>
          <span>09/29</span>
        </div>
      </div>

      {/* Wallets */}
      <div className="absolute top-[4%] right-[4%] grid justify-items-end gap-[0.6em]">
        <span className={cn(chip, 'bg-heading text-white')}>Apple Pay</span>
        <span className={chip}>
          <span className="font-bold text-[#4285f4]">G</span> Google Pay
        </span>
      </div>

      {/* Paid: the receipt */}
      <div className={cn(card, 'absolute right-[6%] bottom-[4%] w-[42%] rotate-[3deg] p-[1em]')}>
        <div className="flex items-center gap-[0.6em]">
          <span className="grid size-[2em] place-items-center rounded-full bg-primary text-primary-foreground">
            <Check className="size-[1.1em]" strokeWidth={3} />
          </span>
          <div>
            <p className="text-[0.75em] text-muted-foreground">Оплачено</p>
            <p className="text-[1.25em] font-bold tracking-[-0.02em]">1 289 ₴</p>
          </div>
        </div>
        <div className="mt-[0.8em] grid gap-[0.35em] border-t border-dashed pt-[0.7em] text-[0.72em] text-muted-foreground">
          <p className="flex items-center gap-[0.4em]">
            <Receipt className="size-[1.2em] text-primary" /> Фіскальний чек на email
          </p>
        </div>
      </div>

      {/* Or cash on delivery */}
      <span className={cn(chip, 'absolute bottom-[10%] left-[4%] text-[0.9em]')}>
        <Package className="size-[1.15em] text-primary" /> Накладений платіж
      </span>
    </>
  )
}

function Chat() {
  return (
    <>
      <div className={cn(card, 'absolute top-1/2 left-[6%] flex w-[64%] -translate-y-1/2 flex-col overflow-hidden')}>
        {/* Header */}
        <div className="flex items-center gap-[0.7em] border-b px-[1em] py-[0.8em]">
          <span className="relative grid size-[2.3em] place-items-center rounded-full bg-primary/12 font-bold text-primary">
            Ю
            <span className="absolute right-0 bottom-0 size-[0.7em] rounded-full border-[0.15em] border-card bg-[#3fb950]" />
          </span>
          <div className="leading-tight">
            <p className="font-semibold">Юлія, BioHarmony</p>
            <p className="text-[0.75em] text-muted-foreground">онлайн · відповідає за 5 хв</p>
          </div>
        </div>
        {/* Messages */}
        <div className="flex flex-col gap-[0.6em] bg-secondary/50 p-[1em] text-[0.9em] leading-snug">
          <span className="self-center rounded-full bg-card/80 px-[0.8em] py-[0.2em] text-[0.75em] text-muted-foreground">Сьогодні</span>
          <p className="max-w-[82%] self-end rounded-[1em] rounded-br-[0.3em] bg-primary px-[0.9em] py-[0.6em] text-primary-foreground">
            Добрий день! Що обрати для імунітету дитині?
          </p>
          <p className="max-w-[86%] self-start rounded-[1em] rounded-bl-[0.3em] bg-card px-[0.9em] py-[0.6em] shadow-sm">
            Вітаю! Підкажу 🌿 Скільки років дитині? Підберу набір і розповім, як приймати.
          </p>
          <span className="flex w-fit items-center gap-[0.25em] rounded-full bg-card px-[0.8em] py-[0.6em] shadow-sm">
            {[0, 1, 2].map((i) => (
              <span
                className="size-[0.45em] animate-bounce rounded-full bg-muted-foreground/60 motion-reduce:animate-none"
                key={i}
                style={{ animationDelay: `${i * 0.15}s` }}
              />
            ))}
          </span>
        </div>
      </div>

      {/* Other ways to reach us */}
      <div className="absolute top-1/2 right-[2%] grid -translate-y-1/2 justify-items-start gap-[0.7em] text-[0.95em]">
        <span className={chip}>
          <Send className="size-[1.1em] text-[#229ed9]" /> Telegram
        </span>
        <span className={chip}>
          <MessageCircle className="size-[1.1em] text-[#7360f2]" /> Viber
        </span>
        <span className={chip}>
          <Phone className="size-[1.1em] text-primary" /> Дзвінок
        </span>
      </div>
    </>
  )
}

/** «Shop — офіційний партнер Brand …» → { shop, brand }; either may be missing. */
function partnerNames(title?: string | null) {
  const plain = (title ?? '').replace(/\*/g, '')
  const brand = plain.match(/партнер\S*\s+([A-ZА-ЯІЇЄҐ][\w’'&.-]*)/u)?.[1] ?? null
  const shop = plain.includes('—') ? plain.split('—')[0].trim() || null : null
  return { shop, brand }
}

function Partner({ title }: { title?: string | null }) {
  const { shop, brand } = partnerNames(title)
  const steps = [
    { icon: Factory, t: brand ? `Завод ${brand}` : 'Виробник' },
    { icon: Store, t: shop ?? 'Магазин' },
    { icon: Heart, t: 'Ви' },
  ]
  return (
    <>
      {/* The certificate */}
      <div className="absolute top-[4%] left-1/2 w-[64%] -translate-x-1/2 -rotate-[2deg] rounded-[0.8em] bg-[#fbf9f3] p-[0.6em] shadow-[0_1.8em_3.4em_-1.4em_rgb(31_51_32/0.45)]">
        <div className="relative rounded-[0.5em] border-[0.12em] border-double border-[#c9a24a]/70 px-[1.4em] pt-[1.3em] pb-[1.5em] text-center">
          <p className="text-[0.65em] font-semibold tracking-[0.28em] text-[#9a7a2e] uppercase">Сертифікат</p>
          <p className="mt-[0.5em] font-heading text-[1.35em] leading-[1.15] font-bold tracking-[-0.02em]">{brand ? `Офіційний партнер ${brand} в Україні` : 'Офіційний партнер виробника'}</p>
          <p className="mt-[0.5em] font-[family-name:var(--font-accent-family)] text-[1.5em] text-primary italic">{shop ?? 'Наш магазин'}</p>
          <div className="mx-auto mt-[0.9em] flex w-[80%] items-end justify-between text-[0.6em] text-muted-foreground">
            <span className="w-[40%] border-t border-heading/30 pt-[0.3em]">Виробник</span>
            <span className="w-[40%] border-t border-heading/30 pt-[0.3em]">Партнер</span>
          </div>
          {/* The seal */}
          <span className="absolute -right-[1.3em] -bottom-[1.4em] grid size-[4.4em] rotate-[12deg] place-items-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#f6dc8e,#c9a24a_60%,#a8822f)] text-[#5b4413] shadow-[0_0.6em_1.2em_-0.4em_rgb(90_60_10/0.6)]">
            <span className="grid size-[82%] place-items-center rounded-full border-[0.1em] border-dashed border-[#7a5a1e]/60 text-center text-[0.55em] leading-tight font-bold tracking-[0.06em] uppercase">
              GMP
              <br />
              ISO
            </span>
          </span>
        </div>
      </div>

      {/* Factory → shop → you */}
      <div className={cn(card, 'absolute bottom-[14%] left-1/2 flex w-[92%] -translate-x-1/2 items-center justify-between px-[1.1em] py-[0.9em]')}>
        {steps.map((s, i) => (
          <React.Fragment key={s.t}>
            <span className="flex items-center gap-[0.5em] text-[0.9em] font-semibold">
              <span className={cn('grid size-[2.1em] place-items-center rounded-full', i === 1 ? 'bg-primary text-primary-foreground' : 'bg-primary/10 text-primary')}>
                <s.icon className="size-[1.1em]" />
              </span>
              {s.t}
            </span>
            {i < steps.length - 1 && <ArrowRight className="size-[1.1em] shrink-0 text-muted-foreground" />}
          </React.Fragment>
        ))}
      </div>

      <span className={cn(chip, 'absolute top-[11%] left-[1%] text-[0.85em]')}>
        <BadgeCheck className="size-[1.15em] text-primary" /> Без посередників
      </span>
    </>
  )
}

const plural = (n: number) => {
  const d = n % 10
  const h = n % 100
  return d === 1 && h !== 11 ? 'товар' : d >= 2 && d <= 4 && (h < 12 || h > 14) ? 'товари' : 'товарів'
}

async function Range() {
  const { sections, total } = await loadRange()
  // Three columns, the middle one raised: each a section's two products and its name
  const lift = ['translate-y-[5%]', '-translate-y-[5%]', 'translate-y-[5%]']
  return (
    <>
      <div className="absolute inset-x-[2%] top-[6%] bottom-[10%] grid grid-cols-3 gap-[0.9em]">
        {sections.map((s, i) => (
          <div className={cn('grid content-center gap-[0.6em]', lift[i])} key={s.href}>
            {s.products.map((p, j) => (
              <div
                className={cn(card, 'relative aspect-square overflow-hidden bg-secondary')}
                key={`${p.image}-${j}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- a small optimised thumbnail (sizedImage) */}
                <img alt="" className="absolute inset-0 size-full object-cover" loading="lazy" src={sizedImage(p.image, 640)} />
              </div>
            ))}
            <span className={cn(chip, 'justify-self-center text-[0.85em]')}>{s.title}</span>
          </div>
        ))}
      </div>
      {total > 0 && (
        <span className={cn(chip, 'absolute bottom-[1%] left-1/2 -translate-x-1/2 bg-primary text-[0.9em] text-primary-foreground')}>
          {total} {plural(total)} у каталозі
        </span>
      )}
    </>
  )
}
