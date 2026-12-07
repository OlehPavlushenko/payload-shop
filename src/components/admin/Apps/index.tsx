// «Налаштування → Додатки» (/admin/apps, a custom view, owner only): the apps this shop is offered (features/catalog
// filtered by the client's config, lib/features) as cards — what it gives, a switch, and where to set it up once on.
// Apps the developer didn't offer this shop aren't listed. Under them «Вбудовані можливості»: bonuses, gift cards and
// the like, whose switch is their own setting (lib/settingApps.server). Server component in ui/AdminPage; the switch is ./AppSwitch
// (POST /api/globals/shop-apps/toggle). Styles in ./index.scss.
import type { AdminViewServerProps } from 'payload'
import React from 'react'

import { AdminPage } from '@/components/admin/ui/AdminPage'
import { FEATURES } from '@/features/catalog'
import { featureList } from '@/lib/features'
import { settingApps } from '@/lib/settingApps.server'

import { AppSwitch } from './AppSwitch'

import './index.scss'

type Card = { key: string; label: string; text: string; on: boolean; manage?: { href: string; label: string }; setting?: boolean }

function CardList({ cards }: { cards: Card[] }) {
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
          <AppSwitch app={a.key} label={a.label} on={a.on} setting={a.setting} />
        </li>
      ))}
    </ul>
  )
}

export async function Apps(props: AdminViewServerProps) {
  const apps: Card[] = featureList()
    .filter((f) => f.offered)
    .map((f) => ({ ...f, manage: FEATURES[f.key].manage }))
  const builtIn: Card[] = (await settingApps(props.initPageResult.req.payload)).map((a) => ({ ...a, setting: true }))
  return (
    <AdminPage
      className="shop-apps"
      job="owner"
      props={props}
      subtitle="Додаткові можливості магазину. Вимкнений додаток зникає з сайту й адмінки, а його дані й налаштування зберігаються — увімкніть знову, і все повернеться."
      title="Додатки"
    >
      <h2 className="shop-apps__heading">Підключувані додатки</h2>
      {apps.length ? <CardList cards={apps} /> : <p>Для цього магазину додатків немає.</p>}
      <h2 className="shop-apps__heading">Вбудовані можливості</h2>
      <CardList cards={builtIn} />
    </AdminPage>
  )
}
