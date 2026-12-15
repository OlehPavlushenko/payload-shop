// The client part of «Категорії й бренди» (./index): tabs Каталог · Бренди · Добірки (kept in ?tab=), a search over
// titles, and in «Каталог» the sections as cards with their categories. Drag a category onto another row (before /
// after it) or onto a section card, or drag a section by its header; ↑ ↓ buttons do the same from the keyboard and
// on phones. Every move is saved at once (POST /api/categories/tree/order: the parent's children in the new order)
// and shown in place — the drop line is an inset shadow, so nothing moves while dragging. «Упорядкувати меню як у
// дереві» rebuilds the dropdowns of menu items that keep their own list (POST /api/categories/tree/sync-menu); the
// others follow the tree by themselves (lib/menuFromTree.server). Read-only without canEdit.
// Uses @payloadcms/ui toast, lucide icons, the shared admin styles (ui/controls via OrdersList) and ./index.scss.
'use client'

import { toast } from '@payloadcms/ui'
import { ArrowDown, ArrowUp, ExternalLink, GripVertical } from 'lucide-react'
import Link from 'next/link'
import React, { useMemo, useState } from 'react'

import type { CatNode } from '@/lib/categories/tree.server'

export type Tab = 'catalog' | 'brands' | 'collections'

const TAB_LABEL: Record<Tab, string> = {
  catalog: 'Каталог',
  brands: 'Бренди',
  collections: 'Добірки',
}
const EDIT = (id: number) => `/admin/collections/categories/${id}`
const byOrder = (a: CatNode, b: CatNode) =>
  (a.sortOrder ?? 999) - (b.sortOrder ?? 999) || a.title.localeCompare(b.title, 'uk')

const goods = (n: number) => {
  const m10 = n % 10
  const m100 = n % 100
  const word =
    m10 === 1 && m100 !== 11
      ? 'товар'
      : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)
        ? 'товари'
        : 'товарів'
  return `${n} ${word}`
}

async function post(path: string, body: object) {
  const r = await fetch(`/api/categories/tree/${path}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const d = await r.json().catch(() => ({ ok: false, message: 'Сервер не відповів' }))
  if (!d.ok) throw new Error(d.message || 'Не вдалося зберегти')
  return d
}

function Thumb({ n, logo = false }: { n: CatNode; logo?: boolean }) {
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

function Count({ n }: { n: CatNode }) {
  return (
    <span
      className="cat-tree__count"
      title={
        n.live !== n.products ? `${n.products - n.live} — чернетки, на сайті не видно` : undefined
      }
    >
      {goods(n.products)}
      {n.live !== n.products && <small> · на сайті {n.live}</small>}
    </span>
  )
}

function MenuBadge({ n }: { n: CatNode }) {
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

function SiteLink({ n }: { n: CatNode }) {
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

type Over = { id: number; pos: 'before' | 'after' | 'into' } | null

export function TreeClient({
  nodes: initial,
  canEdit,
  initialTab,
  manualMenus,
}: {
  nodes: CatNode[]
  canEdit: boolean
  initialTab: Tab
  /** Section items of the header menu that keep their own dropdown (not from the tree). */
  manualMenus: number
}) {
  const [nodes, setNodes] = useState(initial)
  const [tab, setTab] = useState<Tab>(initialTab)
  const [q, setQ] = useState('')
  const [drag, setDrag] = useState<CatNode | null>(null)
  const [over, setOver] = useState<Over>(null)
  const [syncing, setSyncing] = useState(false)

  const sections = useMemo(() => nodes.filter((n) => n.kind === 'section').sort(byOrder), [nodes])
  const sectionIds = new Set(sections.map((s) => s.id))
  const kids = (id: number) =>
    nodes.filter((n) => n.kind === 'category' && n.parent === id).sort(byOrder)
  const orphans = nodes
    .filter((n) => n.kind === 'category' && (n.parent == null || !sectionIds.has(n.parent)))
    .sort(byOrder)
  const brands = nodes
    .filter((n) => n.kind === 'brand')
    .sort((a, b) => a.title.localeCompare(b.title, 'uk'))
  const sets = nodes.filter((n) => n.kind === 'collection').sort(byOrder)
  const counts: Record<Tab, number> = {
    catalog: sections.length + nodes.filter((n) => n.kind === 'category').length,
    brands: brands.length,
    collections: sets.length,
  }

  const needle = q.trim().toLowerCase()
  const hit = (n: CatNode) =>
    !needle || n.title.toLowerCase().includes(needle) || n.slug.includes(needle)
  const canDrag = canEdit && !needle

  const switchTab = (t: Tab) => {
    setTab(t)
    const url = new URL(window.location.href)
    if (t === 'catalog') url.searchParams.delete('tab')
    else url.searchParams.set('tab', t)
    window.history.replaceState(null, '', url)
  }

  /** Puts ids (in this order) under parent, shows it at once and saves it; on an error the old state comes back. */
  async function place(parent: number | null, ids: number[]) {
    const before = nodes
    setNodes((list) =>
      list.map((n) => {
        const i = ids.indexOf(n.id)
        if (i < 0) return n
        return { ...n, sortOrder: i, parent: n.kind === 'category' ? parent : n.parent }
      }),
    )
    try {
      await post('order', { parent, ids })
      toast.success('Порядок збережено')
    } catch (e) {
      setNodes(before)
      toast.error((e as Error).message)
    }
  }

  const move = (n: CatNode, dir: -1 | 1) => {
    const list = n.kind === 'section' ? sections : kids(n.parent ?? -1)
    const i = list.findIndex((x) => x.id === n.id)
    const j = i + dir
    if (i < 0 || j < 0 || j >= list.length) return
    const ids = list.map((x) => x.id)
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
    void place(n.kind === 'section' ? null : n.parent, ids)
  }

  function drop() {
    const d = drag
    const o = over
    setDrag(null)
    setOver(null)
    if (!d || !o || o.id === d.id) return
    const target = nodes.find((n) => n.id === o.id)
    if (!target) return
    if (d.kind === 'section') {
      if (target.kind !== 'section') return
      const ids = sections.filter((s) => s.id !== d.id).map((s) => s.id)
      const at = ids.indexOf(target.id) + (o.pos === 'after' ? 1 : 0)
      ids.splice(at, 0, d.id)
      return void place(null, ids)
    }
    // A category: onto a section (its end) or before / after another category
    const parent = target.kind === 'section' ? target.id : target.parent
    if (parent == null) return
    const ids = kids(parent)
      .filter((k) => k.id !== d.id)
      .map((k) => k.id)
    const at =
      target.kind === 'section' ? ids.length : ids.indexOf(target.id) + (o.pos === 'after' ? 1 : 0)
    ids.splice(at, 0, d.id)
    void place(parent, ids)
  }

  /** Drag handlers for a row: what may be dropped on it and where the line goes. */
  const dropZone = (n: CatNode, into = false) => ({
    onDragOver: (e: React.DragEvent) => {
      if (!drag || drag.id === n.id) return
      if (drag.kind === 'section' ? n.kind !== 'section' : n.kind !== 'category' && !into) return
      e.preventDefault()
      const box = (e.currentTarget as HTMLElement).getBoundingClientRect()
      const pos = into ? 'into' : e.clientY < box.top + box.height / 2 ? 'before' : 'after'
      if (over?.id !== n.id || over.pos !== pos) setOver({ id: n.id, pos })
    },
    onDrop: (e: React.DragEvent) => {
      e.preventDefault()
      drop()
    },
  })
  const dragHandle = (n: CatNode) =>
    canDrag
      ? {
          draggable: true,
          onDragStart: (e: React.DragEvent) => {
            e.dataTransfer.effectAllowed = 'move'
            e.dataTransfer.setData('text/plain', String(n.id))
            setDrag(n)
          },
          onDragEnd: () => {
            setDrag(null)
            setOver(null)
          },
        }
      : {}
  const lineClass = (n: CatNode) =>
    (over?.id === n.id ? ` is-drop-${over.pos}` : '') + (drag?.id === n.id ? ' is-dragging' : '')

  function Arrows({ n, first, last }: { n: CatNode; first: boolean; last: boolean }) {
    if (!canDrag) return null
    return (
      <span className="cat-tree__arrows">
        <button
          aria-label={`«${n.title}» вище`}
          disabled={first}
          onClick={() => move(n, -1)}
          type="button"
        >
          <ArrowUp aria-hidden size={14} />
        </button>
        <button
          aria-label={`«${n.title}» нижче`}
          disabled={last}
          onClick={() => move(n, 1)}
          type="button"
        >
          <ArrowDown aria-hidden size={14} />
        </button>
      </span>
    )
  }

  async function syncMenu() {
    if (
      !window.confirm(
        'Підпункти верхнього меню стануть у тому ж порядку, що й категорії тут; відсутні категорії додадуться. Інші посилання меню залишаться після них. Продовжити?',
      )
    )
      return
    setSyncing(true)
    try {
      const r = await post('sync-menu', {})
      toast.success(`Меню оновлено: розділів ${r.sections}, додано посилань ${r.added}`)
      setTimeout(() => window.location.reload(), 900)
    } catch (e) {
      toast.error((e as Error).message)
      setSyncing(false)
    }
  }

  const notInMenu = nodes.filter(
    (n) => n.kind === 'category' && n.menu == null && n.parent != null && sectionIds.has(n.parent),
  ).length

  return (
    <>
      <div className="orders-list__bar">
        <nav aria-label="Що показати" className="orders-list__tabs">
          {(Object.keys(TAB_LABEL) as Tab[]).map((t) => (
            <a
              aria-current={t === tab ? 'page' : undefined}
              href={t === 'catalog' ? '?' : `?tab=${t}`}
              key={t}
              onClick={(e) => {
                e.preventDefault()
                switchTab(t)
              }}
            >
              {TAB_LABEL[t]} <span>{counts[t]}</span>
            </a>
          ))}
        </nav>
        <div className="orders-list__search" role="search">
          <svg
            aria-hidden
            fill="none"
            height="16"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
            width="16"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            aria-label="Знайти в дереві"
            onChange={(e) => setQ(e.target.value)}
            placeholder="Знайти категорію чи бренд"
            title="Фільтрує список нижче за назвою або адресою (slug)"
            type="search"
            value={q}
          />
        </div>
      </div>

      {tab === 'catalog' && (
        <>
          <p className="cat-tree__note">
            {manualMenus === 0 ? (
              <span>
                Підпункти верхнього меню беруться звідси: порядок тут — порядок у меню сайту. Самі
                розділи, назви й промо-плитки — у{' '}
                <Link href="/admin/globals/header">«Шапка й меню»</Link>.
              </span>
            ) : (
              <>
                <span>
                  {manualMenus === 1 ? 'Один розділ' : `Розділів: ${manualMenus}`} у{' '}
                  <Link href="/admin/globals/header">«Шапка й меню»</Link> мають власні підпункти
                  (галочку «Підпункти з дерева» знято).
                  {notInMenu > 0 ? ` Категорій, яких немає в меню: ${notInMenu}.` : ''}
                </span>
                {canEdit && (
                  <button className="op-btn" disabled={syncing} onClick={syncMenu} type="button">
                    {syncing ? 'Оновлюємо…' : 'Упорядкувати меню як у дереві'}
                  </button>
                )}
              </>
            )}
          </p>

          {sections.map((s, si) => {
            const children = kids(s.id)
            const shown = children.filter(hit)
            if (needle && !hit(s) && !shown.length) return null
            return (
              <section className={`cat-tree__section${lineClass(s)}`} key={s.id} {...dropZone(s)}>
                <header className="cat-tree__row cat-tree__row--section" {...dragHandle(s)}>
                  {canDrag && <GripVertical aria-hidden className="cat-tree__grip" size={16} />}
                  <Thumb n={s} />
                  <a className="cat-tree__title" href={EDIT(s.id)}>
                    {s.title}
                  </a>
                  <MenuBadge n={s} />
                  <Count n={s} />
                  <SiteLink n={s} />
                  <Arrows first={si === 0} last={si === sections.length - 1} n={s} />
                </header>
                {shown.length ? (
                  <ul className="cat-tree__kids">
                    {shown.map((k, ki) => (
                      <li
                        className={`cat-tree__row${lineClass(k)}`}
                        key={k.id}
                        {...dragHandle(k)}
                        {...dropZone(k)}
                      >
                        {canDrag && (
                          <GripVertical aria-hidden className="cat-tree__grip" size={16} />
                        )}
                        <Thumb n={k} />
                        <a className="cat-tree__title" href={EDIT(k.id)}>
                          {k.title}
                        </a>
                        <MenuBadge n={k} />
                        <Count n={k} />
                        <SiteLink n={k} />
                        <Arrows first={ki === 0} last={ki === shown.length - 1} n={k} />
                      </li>
                    ))}
                  </ul>
                ) : (
                  !needle && (
                    <p className="cat-tree__empty" {...dropZone(s, true)}>
                      Категорій немає
                      {s.products ? ` — ${goods(s.products)} лежать прямо в розділі` : ''}.
                      Перетягніть сюди категорію або створіть нову з розділом «{s.title}».
                    </p>
                  )
                )}
              </section>
            )
          })}

          {orphans.filter(hit).length > 0 && (
            <section className="cat-tree__section is-orphans">
              <header className="cat-tree__row cat-tree__row--section">
                <span className="cat-tree__title">Без розділу</span>
                <span className="op-badge op-badge--warn">Не видно в меню й крихтах</span>
              </header>
              <ul className="cat-tree__kids">
                {orphans.filter(hit).map((k) => (
                  <li className={`cat-tree__row${lineClass(k)}`} key={k.id} {...dragHandle(k)}>
                    {canDrag && <GripVertical aria-hidden className="cat-tree__grip" size={16} />}
                    <Thumb n={k} />
                    <a className="cat-tree__title" href={EDIT(k.id)}>
                      {k.title}
                    </a>
                    <Count n={k} />
                    <SiteLink n={k} />
                  </li>
                ))}
              </ul>
              <p className="cat-tree__empty">
                Перетягніть категорію в розділ або оберіть «Розділ» у самій категорії.
              </p>
            </section>
          )}
        </>
      )}

      {tab === 'brands' && (
        <>
          <p className="cat-tree__note">
            <span>
              Бренд — сторінка /brands/… і пункт у фільтрі «Бренд». Логотип — поле «Зображення»
              бренду.
            </span>
          </p>
          <ul className="cat-tree__brands">
            {brands.filter(hit).map((b) => (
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
      )}

      {tab === 'collections' && (
        <>
          <p className="cat-tree__note">
            <span>
              Добірка — набір товарів поза меню: хіти, новинки, набори, лендинг. Її показують блоки
              на сторінках («Список товарів», «Карусель») або посилання.
            </span>
          </p>
          <div className="orders-list__card">
            <ul className="cat-tree__kids is-flat">
              {sets.filter(hit).map((c) => (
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
      )}
    </>
  )
}
