// The frame of the sign-in pages (login, create account, forgot / reset password, find an order): on the soft page
// band one card, centred — on the left the form with tabs «Вхід · Реєстрація» (when `tab` is given), the title and
// a short line; on the right (under the form on a phone) a soft green panel on why an account helps: order
// history with the ТТН, faster checkout, the saved list, and a note that guest orders with the same e-mail join
// the account (on /find-order itself — `note="account"` — the note invites to create an account instead of linking
// to the page you are on). Shows ?warning= / ?error= / ?success= messages (RenderParams). Server component; lucide icons.
import { Heart, Package, ShieldCheck, Zap } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

import { RenderParams } from '@/components/RenderParams'
import { cn } from '@/utilities/cn'

const PERKS = [
  { icon: Package, title: 'Історія замовлень', text: 'Статус, номер ТТН і де зараз посилка.' },
  { icon: Zap, title: 'Швидке оформлення', text: 'Імʼя, телефон і доставка підставляються самі.' },
  { icon: Heart, title: 'Обране', text: 'Відкладайте товари й повертайтеся до них пізніше.' },
]

type Props = {
  title: string
  text?: React.ReactNode
  /** Login and sign-up show tabs to switch between them (the query string — e.g. ?redirect= — is kept). */
  tab?: 'login' | 'register'
  query?: string
  /** The panel's bottom note: a link to «Знайти замовлення» (default) or, on that page, to the account. */
  note?: 'find-order' | 'account'
  children: React.ReactNode
}

export function AuthShell({ title, text, tab, query = '', note = 'find-order', children }: Props) {
  return (
    <section className="bg-muted py-8 md:py-16">
      <div className="container">
        <div className="mx-auto grid max-w-245 overflow-hidden rounded-[calc(var(--radius)*1.4)] border border-border bg-card shadow-[0_1px_2px_rgb(31_51_32/0.04),0_16px_40px_rgb(31_51_32/0.08)] md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <div className="p-6 sm:p-10">
            {tab && (
              <nav
                aria-label="Вхід або реєстрація"
                className="mb-8 grid grid-cols-2 rounded-full bg-muted p-1 text-sm font-medium"
              >
                {(
                  [
                    ['login', 'Вхід', '/login'],
                    ['register', 'Реєстрація', '/create-account'],
                  ] as const
                ).map(([key, label, href]) => (
                  <Link
                    aria-current={tab === key ? 'page' : undefined}
                    className={cn(
                      'rounded-full py-2 text-center transition-colors',
                      tab === key
                        ? 'bg-card text-heading shadow-sm'
                        : 'text-muted-foreground hover:text-heading',
                    )}
                    href={`${href}${query}`}
                    key={key}
                  >
                    {label}
                  </Link>
                ))}
              </nav>
            )}
            <h1 className="font-heading text-[clamp(1.7rem,1vw+1.4rem,2.2rem)] leading-tight font-bold text-heading">
              {title}
            </h1>
            {text && <p className="mt-2 text-[15px] text-muted-foreground">{text}</p>}
            <RenderParams className="[&>div]:mt-4 [&>div]:text-sm" />
            <div className="mt-7">{children}</div>
          </div>

          <aside className="flex flex-col gap-6 border-t border-border bg-secondary/60 p-6 sm:p-10 md:border-t-0 md:border-l">
            <p className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">
              Навіщо кабінет
            </p>
            <ul className="grid gap-5">
              {PERKS.map(({ icon: Icon, title: t, text: d }) => (
                <li className="flex gap-4" key={t}>
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-card text-primary shadow-sm">
                    <Icon aria-hidden className="size-5" strokeWidth={1.75} />
                  </span>
                  <span className="grid gap-0.5">
                    <b className="text-[15px] text-heading">{t}</b>
                    <span className="text-sm text-muted-foreground">{d}</span>
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-auto flex gap-3 rounded-(--radius) bg-card/70 p-4 text-sm text-muted-foreground">
              <ShieldCheck
                aria-hidden
                className="size-5 shrink-0 text-primary"
                strokeWidth={1.75}
              />
              {note === 'account' ? (
                <span>
                  Створіть кабінет на ту ж пошту — і всі ваші замовлення, навіть без реєстрації,
                  зберуться в ньому самі:{' '}
                  <Link
                    className="font-medium text-primary underline-offset-4 hover:underline"
                    href="/create-account"
                  >
                    Створити акаунт
                  </Link>
                  .
                </span>
              ) : (
                <span>
                  Оформили без реєстрації? Замовлення можна знайти за номером і поштою:{' '}
                  <Link
                    className="font-medium text-primary underline-offset-4 hover:underline"
                    href="/find-order"
                  >
                    Знайти замовлення
                  </Link>
                  .
                </span>
              )}
            </p>
          </aside>
        </div>
      </div>
    </section>
  )
}
