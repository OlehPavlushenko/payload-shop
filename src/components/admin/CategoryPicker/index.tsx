'use client'
// A product's «Бренд», «Категорії» and «Підбірки» — three pickers over the ONE `categories` relationship (hasMany),
// split by the category's kind (collections/Categories: brand / section + category / collection). Same data, no
// schema change: the field's value stays the list of category ids. «Бренд» is one choice; «Категорії» are grouped by
// section («Усе в розділі» = the section itself) and shown as «Розділ › Категорія» (a chosen section with a chosen
// category of it shows no chip of its own); «Підбірки» are the hits /
// landing sets. Every list loads whole (./categories: one read per page, shared with «Готовність»), not 10 at a time.
// Ids of an unknown kind stay. The «Підбірки» block holds its place while loading (no jump below). Read-only staff
// see «Без бренду» / «Без категорії» / «Не в підбірках» in grey selects. Up to 1024 px it shows right after the price
// (a portal into ./slot). Client component for the field's admin Field; @payloadcms/ui useField / FieldLabel; ./index.scss.

import { FieldLabel, useField } from '@payloadcms/ui'
import type { RelationshipFieldClientProps } from 'payload'
import React, { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'

import { type Cat, idOf, loadCategories, MENU_KINDS } from './categories'
import { useCategorySlot } from './slot'
import './index.scss'

export function CategoryPicker({ field, path, readOnly }: RelationshipFieldClientProps) {
  const { value, setValue, showError } = useField<unknown[]>({ path: path ?? field.name })
  const [cats, setCats] = useState<Cat[] | null>(null)
  const [failed, setFailed] = useState(false)
  const locked = readOnly || field.admin?.readOnly
  // Phones and tablets: right after the price (./slot), not after the whole form
  const slot = useCategorySlot()

  useEffect(() => {
    let live = true
    loadCategories()
      .then((list) => live && setCats(list))
      .catch(() => live && setFailed(true))
    return () => {
      live = false
    }
  }, [])

  const ids = useMemo(
    () => (Array.isArray(value) ? value.map(idOf).filter((x): x is number => x != null) : []),
    [value],
  )
  const byId = useMemo(() => new Map((cats ?? []).map((c) => [c.id, c])), [cats])
  const kindOf = (id: number) => byId.get(id)?.kind
  const nameOf = (id: number) => {
    const c = byId.get(id)
    if (!c) return `№${id}`
    const parent = c.kind === 'category' && c.parent ? byId.get(c.parent) : null
    return parent ? `${parent.title} › ${c.title}` : c.title
  }
  const set = (next: number[]) => setValue([...new Set(next)])

  const brands = (cats ?? []).filter((c) => c.kind === 'brand')
  const sections = (cats ?? []).filter((c) => c.kind === 'section')
  const leaves = (cats ?? []).filter((c) => c.kind === 'category')
  const picks = (cats ?? []).filter((c) => c.kind === 'collection')
  const sectionIds = new Set(sections.map((s) => s.id))
  const loose = leaves.filter((c) => !c.parent || !sectionIds.has(c.parent))

  const brand = ids.find((id) => kindOf(id) === 'brand') ?? null
  const inMenu = ids.filter((id) => MENU_KINDS.includes(kindOf(id) ?? ''))
  // A section with one of its categories chosen too: only «Розділ › Категорія» is shown (the value keeps both)
  const shownParents = new Set(inMenu.map((id) => byId.get(id)?.parent).filter((x) => x != null))
  const menuChips = inMenu.filter((id) => !(kindOf(id) === 'section' && shownParents.has(id)))
  // × on «Розділ › Категорія»: the hidden section goes too when no other category of it stays
  const remove = (id: number) => {
    const parent = kindOf(id) === 'category' ? byId.get(id)?.parent : null
    const rest = ids.filter((x) => x !== id)
    const keepsParent = rest.some((x) => x !== parent && byId.get(x)?.parent === parent)
    set(parent != null && !keepsParent ? rest.filter((x) => x !== parent) : rest)
  }
  const inPicks = ids.filter((id) => kindOf(id) === 'collection')

  const chips = (list: number[], label: string) =>
    list.length > 0 && (
      <ul aria-label={label} className="cat-picker__chips">
        {list.map((id) => (
          <li className="op-chip is-on" key={id}>
            <span>{nameOf(id)}</span>
            {!locked && (
              <button
                aria-label={`Прибрати «${nameOf(id)}»`}
                onClick={() => remove(id)}
                type="button"
              >
                ×
              </button>
            )}
          </li>
        ))}
      </ul>
    )

  // A native select that adds the chosen one (its value is reset, so the same list can add another)
  const adder = (
    label: string,
    placeholder: string,
    groups: [string, Cat[]][],
    taken: number[],
    none: string,
  ) =>
    // read-only with chips shown: no empty «—» list under them
    locked && taken.length > 0 ? null : (
      <select
        aria-label={label}
        className="cat-picker__select"
        disabled={locked || !cats}
        onChange={(e) => {
          const id = Number(e.target.value)
          if (id) set([...ids, id])
          e.target.value = ''
        }}
        value=""
      >
        <option value="">{!cats ? 'Завантажуємо…' : locked ? none : placeholder}</option>
        {groups.map(([group, list]) => {
          const options = list
            .filter((c) => !taken.includes(c.id))
            .map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))
          return group ? (
            <optgroup key={group} label={group}>
              {options}
            </optgroup>
          ) : (
            options
          )
        })}
      </select>
    )

  const menuGroups: [string, Cat[]][] = [
    ...sections.map((s): [string, Cat[]] => [
      s.title,
      [{ ...s, title: `Усе в розділі «${s.title}»` }, ...leaves.filter((c) => c.parent === s.id)],
    ]),
    ...(loose.length ? [['Інші категорії', loose] as [string, Cat[]]] : []),
  ]

  const ui = (
    <div className={`cat-picker field-type${showError ? ' error' : ''}`}>
      {failed && (
        <p className="cat-picker__note">Не вдалося завантажити список. Оновіть сторінку.</p>
      )}

      <div className="cat-picker__block">
        <FieldLabel htmlFor="cat-picker-brand" label="Бренд" />
        <select
          className="cat-picker__select"
          disabled={locked || !cats}
          id="cat-picker-brand"
          onChange={(e) => {
            const next = Number(e.target.value) || null
            set([...ids.filter((id) => kindOf(id) !== 'brand'), ...(next ? [next] : [])])
          }}
          value={brand ?? ''}
        >
          <option value="">{!cats ? 'Завантажуємо…' : 'Без бренду'}</option>
          {brands.map((b) => (
            <option key={b.id} value={b.id}>
              {b.title}
            </option>
          ))}
        </select>
      </div>

      {/* «Готовність» links here (components/admin/ProductStatus) */}
      <div className="cat-picker__block" id={`field-${path ?? field.name}`}>
        <FieldLabel label="Категорії" />
        {chips(menuChips, 'Обрані категорії')}
        {adder(
          'Додати категорію',
          inMenu.length ? '+ Ще категорія' : 'Оберіть категорію',
          menuGroups,
          inMenu,
          'Без категорії',
        )}
        <p className="cat-picker__hint">
          Де товар у меню магазину. Можна кілька. Для публікації потрібна категорія, бренд або
          підбірка.
        </p>
      </div>

      {(!cats || picks.length > 0) && (
        <div className="cat-picker__block">
          <FieldLabel label="Підбірки" />
          {chips(inPicks, 'Обрані підбірки')}
          {adder(
            'Додати до підбірки',
            '+ Додати до підбірки',
            [['', picks]],
            inPicks,
            'Не в підбірках',
          )}
          <p className="cat-picker__hint">Хіти, набори для лендингів — для блоків на головній.</p>
        </div>
      )}
    </div>
  )
  return slot ? createPortal(ui, slot) : ui
}
