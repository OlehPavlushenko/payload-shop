// The maker drawings of InfoVisual (./index): «partner» (an official partner certificate with its seal and the way
// factory → shop → you), «factory» (two plants on a city plan, names in «…» from the text, the stages), «quality»
// (a batch's control sheet with its stamp) and «sprout» (a grain before and after sprouting, «до ×N» from the text,
// a patent seal). Sized in em (./kit card, chip). Uses lucide-react icons.
import {
  ArrowRight,
  BadgeCheck,
  Check,
  Factory as FactoryIcon,
  FlaskConical,
  Heart,
  Leaf,
  PackageCheck,
  ShieldCheck,
  MapPin,
  Store,
} from 'lucide-react'
import React from 'react'

import { cn } from '@/utilities/cn'

import { card, chip } from './kit'

function partnerNames(title?: string | null) {
  const plain = (title ?? '').replace(/\*/g, '')
  const brand = plain.match(/партнер\S*\s+([A-ZА-ЯІЇЄҐ][\w’'&.-]*)/u)?.[1] ?? null
  const shop = plain.includes('—') ? plain.split('—')[0].trim() || null : null
  return { shop, brand }
}

export function Partner({ title }: { title?: string | null }) {
  const { shop, brand } = partnerNames(title)
  const steps = [
    { icon: FactoryIcon, t: brand ? `Завод ${brand}` : 'Виробник' },
    { icon: Store, t: shop ?? 'Магазин' },
    { icon: Heart, t: 'Ви' },
  ]
  return (
    <>
      {/* The certificate */}
      <div className="absolute top-[4%] left-1/2 w-[64%] -translate-x-1/2 -rotate-2 rounded-[0.8em] bg-[#fbf9f3] p-[0.6em] shadow-[0_1.8em_3.4em_-1.4em_rgb(31_51_32/0.45)]">
        <div className="relative rounded-[0.5em] border-[0.12em] border-double border-[#c9a24a]/70 px-[1.4em] pt-[1.3em] pb-[1.5em] text-center">
          <p className="text-[0.65em] font-semibold tracking-[0.28em] text-[#9a7a2e] uppercase">
            Сертифікат
          </p>
          <p className="mt-[0.5em] font-heading text-[1.35em] leading-[1.15] font-bold tracking-[-0.02em]">
            {brand ? `Офіційний партнер ${brand} в Україні` : 'Офіційний партнер виробника'}
          </p>
          <p className="mt-[0.5em] font-(family-name:--font-accent-family) text-[1.5em] text-primary italic">
            {shop ?? 'Наш магазин'}
          </p>
          <div className="mx-auto mt-[0.9em] flex w-[80%] items-end justify-between text-[0.6em] text-muted-foreground">
            <span className="w-[40%] border-t border-heading/30 pt-[0.3em]">Виробник</span>
            <span className="w-[40%] border-t border-heading/30 pt-[0.3em]">Партнер</span>
          </div>
          {/* The seal */}
          <span className="absolute -right-[1.3em] -bottom-[1.4em] grid size-[4.4em] rotate-12 place-items-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#f6dc8e,#c9a24a_60%,#a8822f)] text-[#5b4413] shadow-[0_0.6em_1.2em_-0.4em_rgb(90_60_10/0.6)]">
            <span className="grid size-[82%] place-items-center rounded-full border-[0.1em] border-dashed border-[#7a5a1e]/60 text-center text-[0.55em] leading-tight font-bold tracking-[0.06em] uppercase">
              GMP
              <br />
              ISO
            </span>
          </span>
        </div>
      </div>

      {/* Factory → shop → you */}
      <div
        className={cn(
          card,
          'absolute bottom-[14%] left-1/2 flex w-[92%] -translate-x-1/2 items-center justify-between px-[1.1em] py-[0.9em]',
        )}
      >
        {steps.map((s, i) => (
          <React.Fragment key={s.t}>
            <span className="flex items-center gap-[0.5em] text-[0.9em] font-semibold">
              <span
                className={cn(
                  'grid size-[2.1em] place-items-center rounded-full',
                  i === 1 ? 'bg-primary text-primary-foreground' : 'bg-primary/10 text-primary',
                )}
              >
                <s.icon className="size-[1.1em]" />
              </span>
              {s.t}
            </span>
            {i < steps.length - 1 && (
              <ArrowRight className="size-[1.1em] shrink-0 text-muted-foreground" />
            )}
          </React.Fragment>
        ))}
      </div>

      <span className={cn(chip, 'absolute top-[11%] left-[1%] text-[0.85em]')}>
        <BadgeCheck className="size-[1.15em] text-primary" /> Без посередників
      </span>
    </>
  )
}

export function Factory({ text }: { text?: string | null }) {
  // Factory names in «…» from the block's text («Фітобіопродукт» виробляє … «Грінмакс» — …)
  const names = [...(text ?? '').matchAll(/«([^»]{2,24})»/g)].map((m) => m[1]).slice(0, 2)
  const plants = names.length ? names : ['Завод 1', 'Завод 2']
  const stages = ['Сировина', 'Виробництво', 'Контроль', 'Пакування']
  const pins = [
    { cls: 'top-[16%] left-[10%]', name: plants[0] },
    { cls: 'top-[34%] right-[6%]', name: plants[1] },
  ].filter((p) => p.name)
  return (
    <>
      {/* A city plan: streets and a river, bleeding past the drawing to the frame's edges */}
      <svg
        className="absolute -inset-x-[40%] -inset-y-[25%] h-[150%] w-[180%]"
        fill="none"
        preserveAspectRatio="none"
        viewBox="0 0 100 100"
      >
        <path
          d="M-5 70 C 20 60, 35 80, 55 66 S 85 40, 105 48"
          stroke="#b9cfe0"
          strokeLinecap="round"
          strokeWidth="7"
          vectorEffect="non-scaling-stroke"
        />
        {[18, 38, 58, 78].map((x) => (
          <path
            d={`M${x} 0 L${x - 6} 100`}
            key={`v${x}`}
            stroke="rgb(31 51 32 / 0.08)"
            strokeWidth="1.2"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        {[22, 44, 88].map((y) => (
          <path
            d={`M0 ${y} L100 ${y - 5}`}
            key={`h${y}`}
            stroke="rgb(31 51 32 / 0.08)"
            strokeWidth="1.2"
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>
      <span className={cn(chip, 'absolute top-[2%] left-1/2 -translate-x-1/2 text-[0.85em]')}>
        <MapPin className="size-[1.1em] text-primary" /> Київ
      </span>
      {pins.map((p, i) => (
        <div className={cn('absolute flex items-center gap-[0.6em]', p.cls)} key={p.name}>
          <span className="grid size-[3em] place-items-center rounded-[0.9em] bg-primary text-primary-foreground shadow-[0_0.9em_1.8em_-0.8em_rgb(31_51_32/0.6)]">
            <FactoryIcon className="size-[1.6em]" />
          </span>
          <span className={cn(card, 'px-[0.9em] py-[0.55em] leading-tight')}>
            <span className="block text-[0.7em] text-muted-foreground">Завод {i + 1}</span>
            <span className="block font-semibold">{p.name}</span>
          </span>
        </div>
      ))}
      {/* The stages */}
      <div
        className={cn(
          card,
          'absolute inset-x-[3%] bottom-[3%] flex items-center justify-between px-[1em] py-[0.85em]',
        )}
      >
        {stages.map((t, i) => (
          <React.Fragment key={t}>
            <span className="flex items-center gap-[0.45em] text-[0.85em] font-semibold">
              <span className="grid size-[1.7em] place-items-center rounded-full bg-primary/10 text-[0.85em] font-bold text-primary">
                {i + 1}
              </span>
              {t}
            </span>
            {i < stages.length - 1 && (
              <ArrowRight className="size-[1em] shrink-0 text-muted-foreground" />
            )}
          </React.Fragment>
        ))}
      </div>
    </>
  )
}

export function Quality() {
  const rows = [
    { icon: Leaf, t: 'Сировина й постачальник' },
    { icon: FlaskConical, t: 'Склад і дозування' },
    { icon: ShieldCheck, t: 'Мікробіологія' },
    { icon: PackageCheck, t: 'Упаковка й маркування' },
  ]
  return (
    <>
      <div
        className={cn(
          card,
          'absolute top-[6%] left-1/2 w-[70%] -translate-x-1/2 rotate-[1.5deg] p-[1.3em]',
        )}
      >
        <div className="flex items-start justify-between gap-[1em]">
          <div>
            <p className="text-[0.68em] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
              Протокол контролю якості
            </p>
            <p className="mt-[0.2em] font-heading text-[1.25em] font-bold tracking-[-0.02em]">
              Партія № 24-117
            </p>
          </div>
          <span className="grid size-[2.4em] shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
            <FlaskConical className="size-[1.3em]" />
          </span>
        </div>
        <ul className="mt-[0.9em] grid gap-[0.55em]">
          {rows.map((r) => (
            <li
              className="flex items-center gap-[0.7em] rounded-[0.6em] bg-secondary/60 px-[0.8em] py-[0.55em] text-[0.88em]"
              key={r.t}
            >
              <r.icon className="size-[1.15em] shrink-0 text-primary" />
              <span className="flex-1">{r.t}</span>
              <span className="grid size-[1.4em] place-items-center rounded-full bg-primary text-primary-foreground">
                <Check className="size-[0.85em]" strokeWidth={3} />
              </span>
            </li>
          ))}
        </ul>
        {/* The stamp */}
        <span className="absolute -right-[1.2em] -bottom-[1.4em] -rotate-[14deg] rounded-[0.5em] border-[0.18em] border-primary/80 px-[0.8em] py-[0.35em] text-[0.95em] font-black tracking-[0.14em] text-primary/85 uppercase">
          Перевірено
        </span>
      </div>
      <span className={cn(chip, 'absolute bottom-[4%] left-[6%] text-[0.85em]')}>
        <BadgeCheck className="size-[1.15em] text-primary" /> GMP · ISO 22716
      </span>
    </>
  )
}

function timesFrom(text?: string | null) {
  const m = text?.match(/до\s+(\d{1,3})\s*раз/i)
  return m ? Number(m[1]) : null
}

function Grain({ sprouted }: { sprouted?: boolean }) {
  return (
    <svg className="h-[7.5em] w-[6em]" viewBox="0 0 80 100">
      {sprouted && (
        <>
          <path
            d="M40 72 C 38 92, 30 94, 26 99 M40 72 C 43 90, 50 94, 55 99"
            fill="none"
            stroke="#b49a6a"
            strokeLinecap="round"
            strokeWidth="2"
          />
          <path
            d="M40 62 C 39 44, 42 30, 40 14"
            fill="none"
            style={{ stroke: 'var(--brand)' }}
            strokeLinecap="round"
            strokeWidth="3.5"
          />
          <path d="M40 38 C 26 34, 18 22, 20 10 C 33 12, 40 24, 40 38 Z" fill="#5f9e52" />
          <path
            d="M40 28 C 54 22, 62 10, 60 0 C 47 4, 40 15, 40 28 Z"
            style={{ fill: 'var(--brand)' }}
          />
        </>
      )}
      <ellipse cx="40" cy="70" fill={sprouted ? '#c99a52' : '#b89a6c'} rx="17" ry="11" />
      <path d="M27 70 Q40 65 53 70" fill="none" stroke="#a87a35" strokeWidth="1.6" />
    </svg>
  )
}

export function Sprout({ text }: { text?: string | null }) {
  const times = timesFrom(text)
  const grows = ['Вітаміни', 'Амінокислоти', 'Антиоксиданти', 'Фітоферменти']
  return (
    <>
      <div className={cn(card, 'absolute top-[5%] left-1/2 w-[76%] -translate-x-1/2 p-[1.3em]')}>
        <p className="text-[0.68em] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
          Корисні речовини в зерні
        </p>
        <div className="mt-[0.6em] grid grid-cols-[1fr_auto_1fr] items-end gap-[0.6em] text-center">
          <div className="grid justify-items-center gap-[0.3em]">
            <Grain />
            <span className="text-[0.8em] text-muted-foreground">Звичайне</span>
          </div>
          <ArrowRight className="mb-[2.4em] size-[1.4em] text-primary" />
          <div className="grid justify-items-center gap-[0.3em]">
            <Grain sprouted />
            <span className="text-[0.8em] font-semibold">Пророщене</span>
          </div>
        </div>
        {/* One bar before, one after: the scale is the text's own «до N раз» */}
        <div className="mt-[0.9em] grid gap-[0.5em] text-[0.8em]">
          <div className="grid grid-cols-[4.5em_1fr] items-center gap-[0.7em]">
            <span className="text-muted-foreground tabular-nums">×1</span>
            <span className="h-[0.7em] rounded-full bg-secondary">
              <span
                className="block h-full rounded-full bg-muted-foreground/40"
                style={{ width: `${times ? Math.max(8, 100 / times) : 25}%` }}
              />
            </span>
          </div>
          <div className="grid grid-cols-[4.5em_1fr] items-center gap-[0.7em]">
            <span className="font-semibold tabular-nums">{times ? `до ×${times}` : 'у рази'}</span>
            <span className="h-[0.7em] rounded-full bg-primary" />
          </div>
        </div>
        <div className="mt-[0.9em] flex flex-wrap gap-[0.4em]">
          {grows.map((g) => (
            <span
              className="inline-flex items-center gap-[0.3em] rounded-full bg-primary/10 px-[0.7em] py-[0.3em] text-[0.75em] font-semibold text-primary"
              key={g}
            >
              <Leaf className="size-[1em]" /> {g}
            </span>
          ))}
        </div>
        <span className="absolute -top-[1.2em] -right-[1.4em] grid size-[4.6em] rotate-10 place-items-center rounded-full bg-primary text-center leading-none text-primary-foreground shadow-[0_0.8em_1.6em_-0.8em_rgb(31_51_32/0.6)]">
          <span>
            <span className="block text-[0.65em] font-semibold">до</span>
            <span className="block font-heading text-[1.5em] font-bold">
              {times ? `×${times}` : 'у рази'}
            </span>
          </span>
        </span>
      </div>
      <span className={cn(chip, 'absolute bottom-[4%] left-[8%] text-[0.85em]')}>
        <ShieldCheck className="size-[1.15em] text-primary" /> Патент України
      </span>
    </>
  )
}
