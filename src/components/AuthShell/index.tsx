// The frame of the sign-in pages (login, create account, forgot password): the soft page band, a white card with
// the title, a short line and the form, and beside it (below on a phone) why an account helps — order history,
// parcel tracking, faster checkout, the saved list. Shows ?warning= / ?error= / ?success= messages (RenderParams).
// Server component; lucide icons.
import { Heart, Package, Truck, Zap } from 'lucide-react'
import React from 'react'

import { RenderParams } from '@/components/RenderParams'

const PERKS = [
  { icon: Package, text: 'Усі ваші замовлення в одному місці' },
  { icon: Truck, text: 'Номер ТТН і де зараз посилка' },
  { icon: Zap, text: 'Швидше оформлення: дані підставляються самі' },
  { icon: Heart, text: 'Обране завжди під рукою' },
]

export function AuthShell({ title, text, children }: { title: string; text?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="bg-muted py-10 md:py-16">
      <div className="container grid items-start gap-8 lg:grid-cols-[minmax(0,560px)_minmax(0,1fr)] lg:gap-16">
        <div className="rounded-[var(--radius)] bg-card p-6 shadow-[0_1px_2px_rgb(31_51_32/0.04),0_8px_24px_rgb(31_51_32/0.06)] md:p-10">
          <h1 className="font-heading text-[clamp(1.8rem,1.2vw+1.4rem,2.4rem)] font-bold text-heading">{title}</h1>
          {text && <p className="mt-2 mb-2 text-[15px] text-muted-foreground">{text}</p>}
          <RenderParams className="[&>div]:my-4 [&>div]:text-sm" />
          <div className="mt-6">{children}</div>
        </div>
        <ul className="grid gap-4 lg:pt-10">
          {PERKS.map(({ icon: Icon, text: t }) => (
            <li className="flex items-center gap-4 text-[15px] text-heading" key={t}>
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">
                <Icon className="size-5" strokeWidth={1.75} />
              </span>
              {t}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
