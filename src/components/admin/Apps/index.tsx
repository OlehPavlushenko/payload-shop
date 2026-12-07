// «Налаштування → Додатки» (/admin/apps, a custom view, owner only): the apps this shop is offered (features/catalog
// filtered by the client's config, lib/features) as cards — what it gives, a switch, and where to set it up once on.
// Apps the developer didn't offer this shop aren't listed. Server component in ui/AdminPage; the switch is ./AppSwitch
// (POST /api/globals/shop-apps/toggle). Styles in ./index.scss.
import type { AdminViewServerProps } from 'payload'
import React from 'react'

import { AdminPage } from '@/components/admin/ui/AdminPage'
import { FEATURES } from '@/features/catalog'
import { featureList } from '@/lib/features'

import { AppSwitch } from './AppSwitch'

import './index.scss'

export async function Apps(props: AdminViewServerProps) {
  const apps = featureList().filter((f) => f.offered)
  return (
    <AdminPage
      className="shop-apps"
      job="owner"
      props={props}
      subtitle="Додаткові можливості магазину. Вимкнений додаток зникає з сайту й адмінки, а його дані й налаштування зберігаються — увімкніть знову, і все повернеться."
      title="Додатки"
    >
      {apps.length ? (
        <ul className="shop-apps__list">
          {apps.map((a) => {
            const manage = FEATURES[a.key].manage
            return (
              <li className="shop-apps__card" key={a.key}>
                <div className="shop-apps__text">
                  <b>{a.label}</b>
                  <span>{a.text}</span>
                  {manage && (
                    <a className="shop-apps__manage" data-on={a.on || undefined} href={manage.href}>
                      {manage.label} →
                    </a>
                  )}
                </div>
                <AppSwitch app={a.key} label={a.label} on={a.on} />
              </li>
            )
          })}
        </ul>
      ) : (
        <p>Для цього магазину додатків немає.</p>
      )}
    </AdminPage>
  )
}
