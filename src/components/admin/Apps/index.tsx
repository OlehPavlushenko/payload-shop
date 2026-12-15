// «Налаштування → Додатки» (/admin/apps, a custom view, owner and developer): the apps this shop is offered
// (features/catalog filtered by the developer's offer / the client's config, lib/features) as cards — what it gives, a
// switch, and where to set it up once on. The owner doesn't see apps that weren't offered; the developer (role
// «Розробник») sees every app with a second switch «Запропоновано цьому магазину». Under them «Вбудовані можливості»: bonuses, gift cards and
// the like, whose switch is their own setting (lib/settingApps.server). Server component in ui/AdminPage; the switch is ./AppSwitch
// (POST /api/globals/shop-apps/toggle). Styles in ./index.scss.
// Admin pass 2026-12-14: one list grouped by what the app is for (GROUPS; «підключувані» vs «вбудовані» meant nothing
// to the owner), two columns on wide screens, and under each app what it still needs (lib/apps/health.server) — shown
// while its switch is on (CSS :has), its line reserved so switching moves nothing.
import type { AdminViewServerProps } from 'payload'
import React from 'react'

import { can } from '@/access/roles'
import { AdminPage } from '@/components/admin/ui/AdminPage'
import { FEATURES } from '@/features/catalog'
import { featureList } from '@/lib/features'
import { appHealth } from '@/lib/apps/health.server'
import { settingApps } from '@/lib/settingApps.server'

import { AppSwitch } from './AppSwitch'

import './index.scss'

type Card = {
  key: string
  label: string
  text: string
  on: boolean
  manage?: { href: string; label: string }
  setting?: boolean
  offered?: boolean
  note?: string
  locked?: boolean
}

/** The page's sections; an app not listed here goes to «Інше». */
const GROUPS: { title: string; keys: string[] }[] = [
  {
    title: 'Продажі й знижки',
    keys: ['bundles', 'volume', 'subscriptions', 'bonuses', 'giftCards', 'installments'],
  },
  { title: 'Залучення покупців', keys: ['popups', 'quiz', 'quizAi', 'abTests'] },
  { title: 'Сервіс для покупців', keys: ['chat', 'reviews', 'recovery', 'sms'] },
  { title: 'Канали продажу й реклама', keys: ['feeds', 'merchant', 'ads'] },
  { title: 'Інструменти', keys: ['migration'] },
]

function CardList({ cards, develop }: { cards: Card[]; develop?: boolean }) {
  return (
    <ul className="shop-apps__list">
      {cards.map((a) => (
        <li className="shop-apps__card" key={a.key}>
          <div className="shop-apps__text">
            <b>{a.label}</b>
            <span>{a.text}</span>
            {a.note ? <p className="shop-apps__note">{a.note}</p> : null}
            {a.manage && (
              <a className="shop-apps__manage" data-on={a.on || undefined} href={a.manage.href}>
                {a.manage.label} →
              </a>
            )}
          </div>
          <div className="shop-apps__switches">
            {develop && a.offered !== undefined && (
              <AppSwitch
                app={a.key}
                label={`${a.label}: запропонувати`}
                mode="offer"
                on={a.offered}
              />
            )}
            {/* Not offered: the switch stays in its place, greyed (no jump when the offer changes) */}
            <AppSwitch
              app={a.key}
              disabled={a.locked || (develop && a.offered === false)}
              label={a.label}
              on={a.on}
              setting={a.setting}
            />
          </div>
        </li>
      ))}
    </ul>
  )
}

export async function Apps(props: AdminViewServerProps) {
  const develop = can(props.initPageResult.req.user, 'develop')
  const owner = can(props.initPageResult.req.user, 'owner')
  const apps: Card[] = featureList()
    .filter((f) => develop || f.offered)
    .map((f) => ({ ...f, manage: FEATURES[f.key].manage }))
  const [setting, health] = await Promise.all([
    settingApps(props.initPageResult.req.payload),
    appHealth(props.initPageResult.req.payload),
  ])
  // Money-related built-in ones (bonuses, gift cards, discounts, SMS) are switched by the owner only
  const all: Card[] = [
    ...apps,
    ...setting.map((a) => ({ ...a, setting: true, locked: !owner })),
  ].map((c) => ({ ...c, note: health[c.key] }))
  const byKey = new Map(all.map((c) => [c.key, c]))
  const listed = new Set(GROUPS.flatMap((g) => g.keys))
  const sections = [
    ...GROUPS,
    { title: 'Інше', keys: all.filter((c) => !listed.has(c.key)).map((c) => c.key) },
  ]
    .map((g) => ({ title: g.title, cards: g.keys.flatMap((k) => byKey.get(k) ?? []) }))
    .filter((g) => g.cards.length)
  return (
    <AdminPage
      className="shop-apps"
      job="setup"
      props={props}
      subtitle="Додаткові можливості магазину. Вимкнений додаток зникає з сайту й адмінки, а його дані й налаштування зберігаються — увімкніть знову, і все повернеться."
      title="Додатки"
    >
      {develop && (
        <p className="shop-apps__dev">
          Ви розробник: лівий перемикач пропонує додаток цьому магазину (власник бачить лише
          запропоновані), правий — вмикає його. Зняти пропозицію = вимкнути; дані додатка
          зберігаються.
        </p>
      )}
      {!owner && (
        <p className="shop-apps__dev">
          Можливості, повʼязані з грошима (бонуси, сертифікати, знижки, SMS), вмикає власник.
        </p>
      )}
      {sections.length ? (
        sections.map((g) => (
          <section className="shop-apps__group" key={g.title}>
            <h2 className="shop-apps__heading">{g.title}</h2>
            <CardList cards={g.cards} develop={develop} />
          </section>
        ))
      ) : (
        <p>Для цього магазину додатків немає.</p>
      )}
    </AdminPage>
  )
}
