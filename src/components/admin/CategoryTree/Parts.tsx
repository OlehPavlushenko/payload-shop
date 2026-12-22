// Pieces of «Категорії й бренди» (./TreeClient): a row's thumbnail, product count (drafts apart), menu badge and
// link to the site, and the «Бренди» and «Добірки» tabs (the lists come in already filtered by the search).
'use client'

import { pluralUk } from '@/lib/plural'
import { ExternalLink } from 'lucide-react'
import React from 'react'

import type { CatNode } from '@/lib/categories/tree.server'

export const EDIT = (id: number) => `/admin/collections/categories/${id}`

export const goods = (n: number) => `${n}\u00a0${pluralUk(n, ['товар', 'товари', 'товарів'])}`

export function Thumb({ n, logo = false }: { n: CatNode; logo?: boolean }) {
  return n.image ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      alt=""
      className={`cat-tree__thumb${logo ? ' is-logo' : ''}`}
      loading="lazy"
      src={n.image}
    />
  ) : (
    <span aria-hidden className="cat-tree__thumb is-empty">
      {n.title.slice(0, 1)}
    </span>
  )
}

export function Count({ n }: { n: CatNode }) {
  return (
    <span
      className="cat-tree__count"
      title={
        n.live !== n.products ? `${n.products - n.live} — чернетки, на сайті не видно` : undefined
      }
    >
      {goods(n.products)}
      {n.live !== n.products && (
        <>
          {' '}
          <small>· на сайті {n.live}</small>
        </>
      )}
    </span>
  )
}

export function MenuBadge({ n }: { n: CatNode }) {
  if (n.menu === 'top') return <span className="op-badge op-badge--good">У верхньому меню</span>
  if (n.menu === 'sub') return <span className="op-badge op-badge--good">У меню</span>
  return (
    <span
      className="op-badge op-badge--warn"
      title="На сайті сторінка є, але в шапці посилання на неї немає"
    >
      Немає в меню
    </span>
  )
}

export function SiteLink({ n }: { n: CatNode }) {
  return (
    <a
      aria-label={`«${n.title}» на сайті`}
      className="cat-tree__site"
      href={n.href}
      rel="noreferrer"
      target="_blank"
      title="Відкрити на сайті"
    >
      <ExternalLink aria-hidden size={15} />
    </a>
  )
}

/** «Бренди»: logos with their product counts. */
export function BrandsTab({ brands }: { brands: CatNode[] }) {
  return (
    <>
      <p className="cat-tree__note">
        <span>
          Бренд — сторінка /brands/… і пункт у фільтрі «Бренд». Логотип — поле «Зображення» бренду.
        </span>
      </p>
      <ul className="cat-tree__brands">
        {brands.map((b) => (
          <li key={b.id}>
            <a className="cat-tree__brand" href={EDIT(b.id)}>
              <Thumb logo n={b} />
              <b>{b.title}</b>
              <Count n={b} />
            </a>
            <SiteLink n={b} />
          </li>
        ))}
      </ul>
    </>
  )
}

/** «Добірки»: where each collection is used (its own page, blocks, the menu). */
export function CollectionsTab({ sets }: { sets: CatNode[] }) {
  return (
    <>
      <p className="cat-tree__note">
        <span>
          Добірка — набір товарів поза меню: хіти, новинки, набори, лендинг. Її показують блоки на
          сторінках («Список товарів», «Карусель») або посилання.
        </span>
      </p>
      <div className="orders-list__card">
        <ul className="cat-tree__kids is-flat">
          {sets.map((c) => (
            <li className="cat-tree__row" key={c.id}>
              <Thumb n={c} />
              <a className="cat-tree__title" href={EDIT(c.id)}>
                {c.title}
              </a>
              <span className="cat-tree__uses">
                {c.landing && <span className="op-badge op-badge--good">Власна сторінка</span>}
                {c.usedOn.map((t) => (
                  <span className="op-badge op-badge--muted" key={t}>
                    Блок: {t}
                  </span>
                ))}
                {c.menu && <span className="op-badge op-badge--good">У меню</span>}
                {!c.landing && !c.usedOn.length && !c.menu && (
                  <span className="op-badge op-badge--warn">Ніде не використовується</span>
                )}
              </span>
              <Count n={c} />
              <SiteLink n={c} />
            </li>
          ))}
        </ul>
      </div>
    </>
  )
}
