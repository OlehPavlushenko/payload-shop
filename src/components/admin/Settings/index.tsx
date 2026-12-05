// «Налаштування» in the admin (/admin/settings, a custom view; the menu's bottom item): the shop's settings as
// cards — checkout and delivery (carriers, payments, notifications, receipts), accounts, redirects, site forms,
// my profile — the marketplace feed addresses (./FeedLinks) and, folded below, «Для розробника»: the plugin's and the shop's technical tables (carts,
// transactions, addresses, variant tables, checkout drafts, product stats, CSV imports and exports). Server
// component in DefaultTemplate (the admin's frame); styles in ./index.scss. Each card shows only to the roles that may
// change it (access/roles); «Для розробника» is the owner's.
import { DefaultTemplate } from '@payloadcms/next/templates'
import type { AdminViewServerProps } from 'payload'
import React from 'react'

import { can, type Job } from '@/access/roles'
import { siteUrl } from '@/lib/seo'

import { FeedLinks } from './FeedLinks'

import './index.scss'

const C = '/admin/collections'

const MAIN: { href: string; title: string; text: string; job?: Job }[] = [
  {
    href: '/admin/globals/checkout-settings',
    title: 'Оформлення й доставка',
    text: 'Перевізники, способи оплати, безкоштовна доставка, сповіщення в Telegram, фіскальні чеки, реквізити.',
    job: 'owner',
  },
  {
    href: '/admin/globals/catalog-filters',
    title: 'Фільтри каталогу',
    text: 'Які фільтри бачать покупці, в якому порядку і як: чекбокси, плитки, перемикачі, швидкі чіпи над товарами.',
    job: 'content',
  },
  {
    href: '/admin/globals/store-access',
    title: 'Доступ до магазину',
    text: 'Закрити магазин до запуску: сторінка «Скоро відкриття», пароль для перегляду, зворотний відлік.',
    job: 'owner',
  },
  {
    href: `${C}/users`,
    title: 'Акаунти й ролі',
    text: 'Хто працює в адмінці (власник, менеджер, контент-менеджер) і покупці з особистим кабінетом.',
    job: 'owner',
  },
  {
    href: `${C}/redirects`,
    title: 'Переадресації',
    text: 'Старі адреси сторінок → нові, щоб не губити відвідувачів і позиції в Google.',
    job: 'content',
  },
  {
    href: `${C}/forms`,
    title: 'Форми сайту',
    text: '«Напишіть нам» та інші форми: поля, лист після відправки.',
    job: 'content',
  },
  {
    href: '/admin/account',
    title: 'Мій профіль',
    text: 'Ваше ім’я, пошта, пароль, мова й тема адмінки.',
  },
]

const TECH = [
  { href: `${C}/checkout-drafts`, title: 'Чернетки оформлень' },
  { href: `${C}/product-stats`, title: 'Статистика товарів (по днях)' },
  { href: `${C}/carts`, title: 'Кошики' },
  { href: `${C}/transactions`, title: 'Транзакції' },
  { href: `${C}/addresses`, title: 'Адреси' },
  { href: `${C}/variants`, title: 'Варіанти товарів' },
  { href: `${C}/variantTypes`, title: 'Типи варіантів' },
  { href: `${C}/variantOptions`, title: 'Значення варіантів' },
  { href: `${C}/imports`, title: 'Імпорти (CSV)' },
  { href: `${C}/exports`, title: 'Експорти (CSV)' },
]

const FEEDS = [
  { file: 'google.xml', title: 'Google Merchant Center', text: 'Google Покупки й реклама товарів. Merchant Center → Товари → Джерела даних → Додати за посиланням.' },
  { file: 'meta.xml', title: 'Facebook та Instagram', text: 'Каталог Meta (Commerce Manager → Каталог → Джерела даних → Запланований фід): магазин в Instagram, динамічна реклама.' },
  { file: 'rozetka.xml', title: 'Rozetka', text: 'YML для кабінету продавця Rozetka (Товари → Імпорт → За посиланням).' },
  { file: 'prom.xml', title: 'Prom.ua', text: 'YML для Prom (Товари та послуги → Імпорт → За посиланням, з регулярним оновленням).' },
  { file: 'hotline.xml', title: 'Hotline', text: 'Прайс для Hotline.ua (кабінет магазину → Прайс-лист → посилання). Лише товари в наявності.' },
]

export async function Settings({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { req, permissions, visibleEntities, locale } = initPageResult
  const cards = MAIN.filter((c) => !c.job || can(req.user, c.job))
  return (
    <DefaultTemplate
      i18n={req.i18n}
      locale={locale}
      params={params}
      payload={req.payload}
      permissions={permissions}
      req={req}
      searchParams={searchParams}
      user={req.user ?? undefined}
      visibleEntities={visibleEntities}
    >
      <div className="shop-settings">
        <h1>Налаштування</h1>
        <div className="shop-settings__grid">
          {cards.map((c) => (
            <a className="shop-settings__card" href={c.href} key={c.href}>
              <b>{c.title}</b>
              <span>{c.text}</span>
            </a>
          ))}
        </div>
        {can(req.user, 'content') && <FeedLinks feeds={FEEDS.map((f) => ({ ...f, url: `${siteUrl()}/feeds/${f.file}` }))} />}
        {can(req.user, 'owner') && (
          <details className="shop-settings__tech">
            <summary>Для розробника</summary>
            <p>
              Службові таблиці магазину. Звичайно їх не відкривають — дані тут заповнюються самі.
            </p>
            <div className="shop-settings__links">
              {TECH.map((t) => (
                <a href={t.href} key={t.href}>
                  {t.title}
                </a>
              ))}
            </div>
          </details>
        )}
      </div>
    </DefaultTemplate>
  )
}
