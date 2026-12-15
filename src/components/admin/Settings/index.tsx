// «Налаштування» in the admin (/admin/settings, a custom view; the menu's bottom item): the shop's settings as
// cards — checkout and delivery (carriers, payments, notifications, receipts), accounts, redirects, site forms,
// my profile — the marketplace feed addresses (./FeedLinks) and, folded below, «Для розробника»: the plugin's and the shop's technical tables (carts,
// transactions, addresses, variant tables, checkout drafts, product stats, CSV imports and exports). Server
// component in ui/AdminPage (the admin's frame); styles in ./index.scss. Each card shows only to the roles that may
// change it (access/roles); «Для розробника» is the owner's. The cards and tables are listed in lib/admin/menu.
import { AdminPage } from '@/components/admin/ui/AdminPage'
import type { AdminViewServerProps } from 'payload'
import Link from 'next/link'
import React from 'react'

import { can } from '@/access/roles'
import { SETTINGS_CARDS, SETTINGS_TECH } from '@/lib/admin/menu'
import { siteUrl } from '@/lib/seo'

import { FeedLinks } from './FeedLinks'

import './index.scss'
import { featureList, featureOn } from '@/lib/features'

const FEEDS = [
  {
    file: 'google.xml',
    title: 'Google Merchant Center',
    text: 'Google Покупки й реклама товарів. Merchant Center → Товари → Джерела даних → Додати за посиланням.',
  },
  {
    file: 'meta.xml',
    title: 'Facebook та Instagram',
    text: 'Каталог Meta (Commerce Manager → Каталог → Джерела даних → Запланований фід): магазин в Instagram, динамічна реклама.',
  },
  {
    file: 'rozetka.xml',
    title: 'Rozetka',
    text: 'YML для кабінету продавця Rozetka (Товари → Імпорт → За посиланням).',
  },
  {
    file: 'prom.xml',
    title: 'Prom.ua',
    text: 'YML для Prom (Товари та послуги → Імпорт → За посиланням, з регулярним оновленням).',
  },
  {
    file: 'hotline.xml',
    title: 'Hotline',
    text: 'Прайс для Hotline.ua (кабінет магазину → Прайс-лист → посилання). Лише товари в наявності.',
  },
]

export async function Settings(props: AdminViewServerProps) {
  const { initPageResult } = props
  const { req } = initPageResult
  const cards = SETTINGS_CARDS.filter((c) => !c.job || can(req.user, c.job))
  return (
    <AdminPage className="shop-settings" job="staff" props={props} title="Налаштування">
      <div className="shop-settings__grid">
        {cards.map((c) => (
          <a className="shop-settings__card" href={c.href} key={c.href}>
            <b>{c.title}</b>
            <span>{c.text}</span>
          </a>
        ))}
      </div>
      {can(req.user, 'content') && featureOn('feeds') && (
        <FeedLinks feeds={FEEDS.map((f) => ({ ...f, url: `${siteUrl()}/feeds/${f.file}` }))} />
      )}
      {can(req.user, 'setup') && (
        <details className="shop-settings__tech">
          <summary>Для розробника</summary>
          <p className="shop-settings__version">
            Версія магазину: <b>v{process.env.SHOP_VERSION}</b>
            {process.env.SHOP_COMMIT ? ` · ${process.env.SHOP_COMMIT}` : ''} (оновлення —
            deploy/update.sh, список змін — CHANGELOG.md)
          </p>
          <h3 className="shop-settings__sub">Модулі магазину</h3>
          <p>
            Які модулі пропонуються цьому магазину, вирішує розробник (роль «Розробник») у{' '}
            <Link href="/admin/apps">«Додатки»</Link>; без його вибору —
            clients/&lt;клієнт&gt;/client.config.ts (docs/ARCHITECTURE.md). Вмикає запропоновані
            власник там само. Вимкнений модуль схований в адмінці, а його сторінки відповідають 404.
          </p>
          <ul className="shop-settings__features">
            {featureList().map((f) => (
              <li key={f.key}>
                <b>{f.label}</b>{' '}
                <span className={f.on ? 'is-on' : 'is-off'}>
                  {!f.offered ? 'не пропонується' : f.on ? 'увімкнено' : 'вимкнено'}
                </span>
                <small>{f.text}</small>
              </li>
            ))}
          </ul>
          {can(req.user, 'owner') && (
            <>
              <h3 className="shop-settings__sub">Службові таблиці</h3>
              <p>Звичайно їх не відкривають — дані тут заповнюються самі.</p>
              <div className="shop-settings__links">
                {SETTINGS_TECH.map((t) => (
                  <a href={t.href} key={t.href}>
                    {t.title}
                  </a>
                ))}
              </div>
            </>
          )}
        </details>
      )}
    </AdminPage>
  )
}
