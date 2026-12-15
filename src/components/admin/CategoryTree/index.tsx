// «Товари → Категорії й бренди» (/admin/catalog, a custom view for every staff role): the catalogue as a tree
// instead of one flat table — tabs Каталог (sections with their categories in the menu's order, drag to reorder,
// product counts, whether each is in the header menu), Бренди (logo tiles) and Добірки (sets outside the menu and
// where they are used). Editing (drag, ↑↓, «Упорядкувати меню») only for the content manager and the owner; the
// manager sees it read-only. The plain table stays at /admin/collections/categories («Таблицею»: import / export).
// Server component: ../ui/AdminPage, lib/categories/tree.server (loadCatalogWithMenu), ./TreeClient.
import type { AdminViewServerProps } from 'payload'
import Link from 'next/link'
import React from 'react'

import { can } from '@/access/roles'
import { loadCatalogWithMenu } from '@/lib/categories/tree.server'
import { firstParam } from '@/lib/admin/format'

import { AdminPage } from '../ui/AdminPage'
import { TreeClient, type Tab } from './TreeClient'
import './index.scss'

const TABS: Tab[] = ['catalog', 'brands', 'collections']

export async function CategoryTree(props: AdminViewServerProps) {
  const { req } = props.initPageResult
  const { nodes, manualMenus } = await loadCatalogWithMenu(req.payload)
  const asked = firstParam(props.searchParams?.tab) as Tab | undefined
  const tab = asked && TABS.includes(asked) ? asked : 'catalog'
  const canEdit = can(req.user, 'content')
  return (
    <AdminPage
      actions={
        <div className="op-row">
          <Link
            className="op-btn"
            href="/admin/collections/categories"
            title="Звичайна таблиця: імпорт і експорт CSV, масові дії"
          >
            Таблицею
          </Link>
          {canEdit && (
            <Link className="op-btn op-btn--primary" href="/admin/collections/categories/create">
              + Додати
            </Link>
          )}
        </div>
      }
      className="cat-tree"
      job="staff"
      props={props}
      subtitle="Розділи верхнього меню з їхніми категоріями, бренди й добірки. Порядок змінюється перетягуванням."
      title="Категорії й бренди"
    >
      <TreeClient canEdit={canEdit} initialTab={tab} manualMenus={manualMenus} nodes={nodes} />
    </AdminPage>
  )
}
