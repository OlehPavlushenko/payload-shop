'use client'
// «Мої вигляди» under a list's filters (client component; the orders and products lists): the manager saves the tab,
// search and filters now open under a name («Нова Пошта, не оплачені») and opens them later with one click. A chip per
// view (the open one highlighted), «×» on a chip forgets it, «+ Зберегти вигляд» asks for the name (ui/askText; the
// server's suggestion from the chosen tab and filters) — greyed while there is nothing new to save, so the row keeps
// its place. Kept per person in Payload's preferences («saved-views-<list>», usePreferences — no table of our own),
// at most 12; the list's server component reads them first (lib/admin/savedViews.server), so the row comes with the
// page. A name already used by another view asks before replacing it. Styles: ./listFilters.scss (.saved-views).
import { toast, usePreferences } from '@payloadcms/ui'
import Link from 'next/link'
import React, { useState } from 'react'

import { savedViewsKey, type SavedView, type SavedViewsList } from '@/lib/admin/viewQuery'

import { askConfirm, askText } from './askConfirm'
import './listFilters.scss'

const MAX_VIEWS = 12

export function SavedViews({
  list,
  path,
  current,
  initial,
}: {
  list: SavedViewsList
  /** The list's address (/admin/collections/orders) */
  path: string
  /** The open list: its checked query (sorted, no page; '' = the plain list) and a suggested name */
  current: { query: string; name: string }
  /** The person's views, read by the server with the page */
  initial: SavedView[]
}) {
  const { setPreference } = usePreferences()
  const [views, setViews] = useState(initial)

  /** Shows the new list at once; puts the old one back if the preference didn't save. */
  const keep = async (next: SavedView[], before: SavedView[]) => {
    setViews(next)
    try {
      await setPreference(savedViewsKey(list), { views: next })
      return true
    } catch {
      setViews(before)
      toast.error('Не вдалося зберегти вигляди — спробуйте ще раз.')
      return false
    }
  }

  const save = async () => {
    const name = await askText({
      title: 'Зберегти вигляд',
      text: 'Відкриватиметься цей список із тими самими вкладкою, пошуком і фільтрами. Бачите лише ви.',
      ok: 'Зберегти',
      input: { label: 'Назва', value: current.name, maxLength: 40 },
    })
    if (!name) return
    const clash = views.find((v) => v.name === name && v.query !== current.query)
    if (
      clash &&
      !(await askConfirm({
        title: `Замінити «${name}»?`,
        text: 'Вигляд із такою назвою вже є — він відкриватиме цей список замість старого.',
        ok: 'Замінити',
      }))
    )
      return
    const others = views.filter((v) => v.query !== current.query && v !== clash)
    if (others.length >= MAX_VIEWS) {
      toast.error(`Можна зберегти до ${MAX_VIEWS} виглядів — приберіть зайвий («×»).`)
      return
    }
    if (await keep([...others, { name, query: current.query }], views))
      toast.success(`Збережено: «${name}»`)
  }

  const canSave = !!current.query && !views.some((v) => v.query === current.query)

  return (
    <div aria-label="Мої вигляди" className="saved-views" role="group">
      <span className="saved-views__title">Мої вигляди</span>
      {views.map((v) => (
        <span
          className={`saved-views__chip${v.query === current.query ? ' is-on' : ''}`}
          key={v.query}
        >
          <Link
            aria-current={v.query === current.query ? 'page' : undefined}
            href={`${path}${v.query ? `?${v.query}` : ''}`}
          >
            {v.name}
          </Link>
          <button
            aria-label={`Прибрати вигляд «${v.name}»`}
            onClick={() =>
              void keep(
                views.filter((x) => x !== v),
                views,
              )
            }
            type="button"
          >
            ×
          </button>
        </span>
      ))}
      <button
        className="op-btn op-btn--ghost saved-views__add"
        disabled={!canSave}
        onClick={() => void save()}
        title={
          canSave
            ? undefined
            : current.query
              ? 'Цей список уже збережено'
              : 'Оберіть вкладку, фільтр чи пошук — і збережіть такий список'
        }
        type="button"
      >
        + Зберегти вигляд
      </button>
    </div>
  )
}
