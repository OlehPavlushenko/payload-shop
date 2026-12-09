// «Налаштування → Додатки» (/admin/apps, a custom view, owner and developer): the apps this shop is offered
// (features/catalog filtered by the developer's offer / the client's config, lib/features) as cards — what it gives, a
// switch, and where to set it up once on. The owner doesn't see apps that weren't offered; the developer (role
// «Розробник») sees every app with a second switch «Запропоновано цьому магазину». Under them «Вбудовані можливості»: bonuses, gift cards and
// the like, whose switch is their own setting (lib/settingApps.server). Server component in ui/AdminPage; the switch is ./AppSwitch
// (POST /api/globals/shop-apps/toggle). Styles in ./index.scss.
import type { AdminViewServerProps } from 'payload'
import React from 'react'

import { can } from '@/access/roles'
import { AdminPage } from '@/components/admin/ui/AdminPage'
import { FEATURES } from '@/features/catalog'
import { featureList } from '@/lib/features'
import { settingApps } from '@/lib/settingApps.server'

import { AppSwitch } from './AppSwitch'

import './index.scss'

type Card = { key: string; label: string; text: string; on: boolean; manage?: { href: string; label: string }; setting?: boolean; offered?: boolean }

function CardList({ cards, develop, locked }: { cards: Card[]; develop?: boolean; locked?: boolean }) {
  return (
    <ul className="shop-apps__list">
      {cards.map((a) => (
        <li className="shop-apps__card" key={a.key}>
          <div className="shop-apps__text">
            <b>{a.label}</b>
            <span>{a.text}</span>
            {a.manage && (
              <a className="shop-apps__manage" data-on={a.on || undefined} href={a.manage.href}>
                {a.manage.label} →
              </a>
            )}
          </div>
          <div className="shop-apps__switches">
            {develop && a.offered !== undefined && <AppSwitch app={a.key} label={`${a.label}: запропонувати`} mode="offer" on={a.offered} />}
            {/* Not offered: the switch stays in its place, greyed (no jump when the offer changes) */}
            <AppSwitch app={a.key} disabled={locked || (develop && a.offered === false)} label={a.label} on={a.on} setting={a.setting} />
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
  const builtIn: Card[] = (await settingApps(props.initPageResult.req.payload)).map((a) => ({ ...a, setting: true }))
  return (
    <AdminPage
      className="shop-apps"
      job="setup"
      props={props}
      subtitle="Додаткові можливості магазину. Вимкнений додаток зникає з сайту й адмінки, а його дані й налаштування зберігаються — увімкніть знову, і все повернеться."
      title="Додатки"
    >
      <h2 className="shop-apps__heading">Підключувані додатки</h2>
      {develop && (
        <p className="shop-apps__dev">
          Ви розробник: лівий перемикач пропонує додаток цьому магазину (власник бачить лише запропоновані), правий — вмикає
          його. Зняти пропозицію = вимкнути; дані додатка зберігаються.
        </p>
      )}
      {apps.length ? <CardList cards={apps} develop={develop} /> : <p>Для цього магазину додатків немає.</p>}
      <h2 className="shop-apps__heading">Вбудовані можливості</h2>
      {!owner && <p className="shop-apps__dev">Вбудовані можливості повʼязані з грошима (бонуси, сертифікати, знижки, SMS) — їх вмикає власник.</p>}
      <CardList cards={builtIn} locked={!owner} />
    </AdminPage>
  )
}
