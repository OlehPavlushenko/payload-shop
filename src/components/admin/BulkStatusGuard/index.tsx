'use client'
// In lists with drafts (products, pages, posts) the bar over selected rows offered «Опублікувати» for rows that
// are already published and «Скасувати публікацію» for drafts. This reads the selected rows' _status from the
// current page (useSelection + useListQuery) and hides the button that would change nothing: all published → no
// «Опублікувати», all drafts → no «Скасувати публікацію». «Вибрати всі (N)» across pages: both stay (the other
// pages are unknown). Hides by a scoped <style> on the buttons' aria-label (Payload gives them no class).
// Added to every drafts collection's beforeListTable by plugins/tidyColumns. Uses @payloadcms/ui.
import { useListQuery, useSelection, useTranslation } from '@payloadcms/ui'
import React from 'react'

export function BulkStatusGuard() {
  const { selected, selectAll } = useSelection()
  const { data } = useListQuery()
  const { t } = useTranslation()
  if (String(selectAll) === 'allAvailable') return null // SelectAllStatus.AllAvailable (the enum is not exported)
  const ids = new Set([...selected].filter(([, on]) => on).map(([id]) => String(id)))
  if (!ids.size) return null
  const statuses = (data?.docs ?? [])
    .filter((d) => ids.has(String(d.id)))
    .map((d) => (d as { _status?: string })._status)
  if (statuses.length !== ids.size) return null
  const hide = statuses.every((s) => s === 'published')
    ? t('version:publish')
    : statuses.every((s) => s !== 'published')
      ? t('version:unpublish')
      : null
  if (!hide) return null
  return <style>{`.list-selection button[aria-label=${JSON.stringify(hide)}]{display:none}`}</style>
}
