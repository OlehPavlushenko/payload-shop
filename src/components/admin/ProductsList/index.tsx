// The products list in the admin, a manager's work table on the orders list's frame (replaces the collection's
// default list view; server component): tabs with counts — Усі, В наявності, Закінчуються, Немає в наявності,
// Чернетки, Без фото — a search by name or SKU (a variant's too; the list follows the typing, SearchBox) in one row with the tabs, 50 products a page
// (admin/Pager), «Бренд» / «Категорія» filters and «Порядок» under the tabs (ProductFilters, ?brand= / ?cat= /
// ?sort=, by name by default — lib/products/sorts — so a price change never moves rows) and «Мої вигляди»
// (ui/SavedViews: the tab, search, filters and order saved under a name), each row with the main photo, name, brand and SKU, price, old price, stock (a variant product: the
// sum of its variants and «N варіантів»), status and when it changed. ProductsTable edits a simple product's price, old
// price and stock in the row and changes ticked rows at once (price ±%, publish / to drafts); «+ Додати товар» asks for the name first (NewProduct).
// Tabs, search and rows: lib/products/adminList.server. Every staff role sees the list; editing needs the «content»
// job (access/roles). The trash route renders ./Trash («Видалені товари»; a «Видалені (N)» link over the list).
// Styles: ../OrdersList/index.scss (shared list frame) + ./index.scss.
import type { ListViewServerProps } from 'payload'
import React from 'react'
import { ChosenTab } from '@/components/admin/ui/ChosenTab'

import { can } from '@/access/roles'
import { firstParam } from '@/lib/admin/format'
import {
  findProductTab,
  loadProductRows,
  PRODUCT_TABS,
  productFilters,
  productListQuery,
} from '@/lib/products/adminList.server'
import { findProductSort } from '@/lib/products/sorts'
import { LOW_STOCK } from '@/lib/stock'
import { Pager } from '@/components/admin/Pager'
import { SavedViews } from '@/components/admin/ui/SavedViews'
import { loadSavedViews } from '@/lib/admin/savedViews.server'
import { viewQuery } from '@/lib/admin/viewQuery'

import { NewProduct } from './NewProduct'
import { ProductFilters } from './ProductFilters'
import { ProductsTable } from './ProductsTable'
import { SearchBox } from './SearchBox'
import { ProductsTrash, trashCount } from './Trash'
import '../OrdersList/index.scss'
import './index.scss'

const PER_PAGE = 50
const BASE = '/admin/collections/products'
/** What a saved view of this list keeps (lib/admin/viewQuery) */
const VIEW_KEYS = ['tab', 'q', 'brand', 'cat', 'sort'] as const

export async function ProductsList(props: ListViewServerProps) {
  const { payload, searchParams } = props
  // Reads drafts with overrideAccess: staff only (a signed-in buyer may read published products)
  if (!can(props.user, 'staff')) {
    return (
      <div className="gutter--left gutter--right" style={{ paddingTop: 48 }}>
        <h1>Немає доступу</h1>
        <p>Товари бачать працівники магазину.</p>
      </div>
    )
  }
  // Payload opens the trash (/products/trash) with this same list view: our «Видалені товари» there
  const canEdit = can(props.user, 'content')
  if (props.viewType === 'trash')
    return <ProductsTrash base={BASE} canEdit={canEdit} payload={payload} />
  const tab = findProductTab(firstParam(searchParams?.tab))
  const q = (firstParam(searchParams?.q) ?? '').trim().slice(0, 80)
  const page = Math.max(1, Number(firstParam(searchParams?.page)) || 1)
  const brand = Number(firstParam(searchParams?.brand)) || null
  const category = Number(firstParam(searchParams?.cat)) || null
  const order = findProductSort(firstParam(searchParams?.sort))

  const [{ where, stock }, filters, deleted, views] = await Promise.all([
    productListQuery(payload, q, { brand, category }),
    productFilters(payload),
    trashCount(payload),
    loadSavedViews(payload, props.user, 'products'),
  ])
  const [counts, result] = await Promise.all([
    Promise.all(
      PRODUCT_TABS.map((t) =>
        payload.count({ collection: 'products', where: where(t), overrideAccess: true }),
      ),
    ),
    payload.find({
      collection: 'products',
      where: where(tab),
      sort: order.sort,
      limit: PER_PAGE,
      page,
      depth: 0,
      overrideAccess: true,
      select: {
        title: true,
        sku: true,
        priceInUAH: true,
        compareAtPriceInUAH: true,
        inventory: true,
        enableVariants: true,
        _status: true,
        updatedAt: true,
        gallery: true,
        categories: true,
      },
    }),
  ])
  const rows = await loadProductRows(payload, result.docs, stock)

  const link = (changes: Record<string, string | number | null>) => {
    const p = new URLSearchParams()
    const next = { tab: tab.key, q, brand, cat: category, sort: order.key, page: 1, ...changes }
    for (const [k, v] of Object.entries(next))
      if (v && !(k === 'tab' && v === 'all') && !(k === 'page' && v === 1)) p.set(k, String(v))
    const s = p.toString()
    return `${BASE}${s ? `?${s}` : ''}`
  }

  const filtered = brand || category
  const empty = q
    ? {
        title: `Нічого не знайшли за «${q}»`,
        text: filtered
          ? 'Перевірте назву чи артикул або скиньте фільтри.'
          : tab.key === 'all'
            ? 'Перевірте назву чи артикул.'
            : 'Перевірте назву чи артикул або шукайте в «Усі».',
      }
    : filtered
      ? {
          title: 'Таких товарів немає',
          text: 'Оберіть інший бренд чи категорію або скиньте фільтри.',
        }
      : tab.key === 'all'
        ? {
            title: 'Товарів ще немає',
            text: 'Додайте перший товар — кнопка «+ Додати товар» вгорі.',
          }
        : tab.key === 'low'
          ? {
              title: 'Нічого не закінчується',
              text: `Тут товари, яких лишилось ${LOW_STOCK} шт. або менше.`,
            }
          : { title: `«${tab.label}» — порожньо`, text: 'Тут нічого не чекає на вас.' }

  return (
    <div className="orders-list products-list">
      <header className="orders-list__head orders-list__head--row">
        <div>
          <h1>Товари</h1>
          <p className="products-list__lead">
            {canEdit
              ? 'Ціну, стару ціну й залишок простого товару міняйте просто в рядку: Enter\u00a0— зберегти. Натисніть на назву, щоб відкрити товар.'
              : 'Натисніть на назву, щоб відкрити товар.'}
          </p>
        </div>
        <div className="products-list__head-actions">
          {deleted > 0 && (
            <a className="op-muted products-list__trash" href={`${BASE}/trash`}>
              Видалені ({deleted})
            </a>
          )}
          {canEdit && <NewProduct />}
        </div>
      </header>

      <div className="orders-list__bar">
        <nav aria-label="Добірки товарів" className="orders-list__tabs">
          {PRODUCT_TABS.map((t, i) => (
            <a
              aria-current={t.key === tab.key ? 'page' : undefined}
              href={link({ tab: t.key })}
              key={t.key}
            >
              {t.label} <span>{counts[i].totalDocs}</span>
            </a>
          ))}
        </nav>
        <ChosenTab />

        <form action={BASE} className="orders-list__search" method="get" role="search">
          {tab.key !== 'all' && <input name="tab" type="hidden" value={tab.key} />}
          {brand && <input name="brand" type="hidden" value={brand} />}
          {category && <input name="cat" type="hidden" value={category} />}
          {order.key && <input name="sort" type="hidden" value={order.key} />}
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
          <SearchBox defaultValue={q} />
          {q && (
            <a aria-label="Скинути пошук" className="orders-list__clear" href={link({ q: null })}>
              ×
            </a>
          )}
        </form>
      </div>

      <ProductFilters
        brand={brand}
        brands={filters.brands}
        categories={filters.categories}
        category={category}
        sort={order.key}
      />
      <SavedViews
        current={{
          // From the checked values only (an unknown ?brand= or ?sort= is not a view)
          query: viewQuery(
            {
              tab: tab.key,
              q,
              brand: brand ? String(brand) : '',
              cat: category ? String(category) : '',
              sort: order.key,
            },
            VIEW_KEYS,
          ),
          name:
            [
              tab.key !== 'all' && tab.label,
              q && `«${q}»`,
              filters.brands.find((b) => b.id === brand)?.label,
              filters.categories.find((c) => c.id === category)?.label,
              order.key && order.label,
            ]
              .filter(Boolean)
              .join(' · ') || 'Усі товари',
        }}
        initial={views}
        list="products"
        path={BASE}
      />

      <ProductsTable canEdit={canEdit} empty={empty} rows={rows} />

      <Pager
        empty="" // the table's own empty state already says it
        href={(p) => link({ page: p })}
        page={page}
        perPage={PER_PAGE}
        total={result.totalDocs}
      />
    </div>
  )
}
