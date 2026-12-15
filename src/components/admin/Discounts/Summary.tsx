// The live summary of a discount in the form's sidebar (docs/DISCOUNTS.md §6.1): one line as the buyer and the
// manager would say it — «−10% на «Biox» · автоматично · поєднується з усіма · до 6 грудня» — rebuilt as the form
// changes; category, product and gift names are fetched by id (REST /api/categories, /api/products). Off → «вимкнена».
// A UI field of the Discounts collection. Uses @payloadcms/ui useFormFields and lib/currency formatUAH.
'use client'

import { KYIV_TZ } from '@/lib/dates'
import { useFormFields } from '@payloadcms/ui'
import React, { useEffect, useState } from 'react'

import { formatUAH } from '@/lib/currency'

import './index.scss'

type Fields = Record<string, { value?: unknown }>
const ids = (v: unknown): number[] =>
  (Array.isArray(v) ? v : [])
    .map((x) =>
      x && typeof x === 'object'
        ? ((x as { value?: number; id?: number }).value ?? (x as { id?: number }).id)
        : x,
    )
    .filter((x): x is number => typeof x === 'number')

function useTitles(collection: 'categories' | 'products', list: number[]) {
  const [titles, setTitles] = useState<string[]>([])
  const key = list.join(',')
  // Nothing chosen: no names (adjusted while rendering, not in an effect)
  if (!key && titles.length) setTitles([])
  useEffect(() => {
    if (!key) return
    const q = key
      .split(',')
      .map((id, i) => `where[id][in][${i}]=${id}`)
      .join('&')
    fetch(`/api/${collection}?${q}&depth=0&limit=20&select[title]=true`, { credentials: 'include' })
      .then((r) => r.json())
      .then((d: { docs?: { title?: string }[] }) =>
        setTitles((d.docs ?? []).map((x) => x.title ?? '').filter(Boolean)),
      )
      .catch(() => setTitles([]))
  }, [collection, key])
  return titles
}

const dateUk = (v: unknown) =>
  typeof v === 'string' && v
    ? new Date(v).toLocaleDateString('uk-UA', {
        day: 'numeric',
        month: 'long',
        timeZone: KYIV_TZ,
      })
    : ''

export const Summary: React.FC = () => {
  const f = useFormFields(([fields]) => fields as Fields)
  const v = (k: string) => f[k]?.value
  const type = String(v('type') ?? 'percentage')
  const appliesTo = String(v('appliesTo') ?? 'order')
  const cats = useTitles('categories', appliesTo === 'categories' ? ids(v('categories')) : [])
  const prods = useTitles('products', appliesTo === 'products' ? ids(v('products')) : [])
  const gift = useTitles('products', type === 'gift' ? ids(v('giftProduct')) : [])

  const n = (k: string) => Number(v(k) ?? 0)
  const scope =
    appliesTo === 'categories'
      ? cats.length
        ? `на ${cats.map((t) => `«${t}»`).join(', ')}`
        : 'на категорії (оберіть)'
      : appliesTo === 'products'
        ? prods.length === 1
          ? `на «${prods[0]}»`
          : `на ${prods.length || 'вибрані'} товари`
        : appliesTo === 'all'
          ? 'на всі товари'
          : 'на замовлення'
  const benefit = (() => {
    switch (type) {
      case 'percentage':
        return `−${n('percent') || '?'}% ${scope}`
      case 'fixed':
        return `−${formatUAH(n('amount'))} на замовлення`
      case 'fixedPerItem':
        return `−${formatUAH(n('amount'))} за шт. ${scope}`
      case 'fixedPrice':
        return `ціна ${formatUAH(n('fixedPrice'))} за шт. ${scope}`
      case 'bxgy':
        return (n('getPercent') || 100) >= 100
          ? `${n('buyQty') || 2}+${n('getQty') || 1} ${scope}`
          : `купи ${n('buyQty') || 2} — ще ${n('getQty') || 1} −${n('getPercent')}% ${scope}`
      case 'nthItem':
        return `кожен ${n('nth') || 2}-й −${n('percent') || '?'}% ${scope}`
      case 'gift':
        return `подарунок${gift[0] ? ` «${gift[0]}»` : ''}`
      case 'freeShipping':
        return 'безкоштовна доставка'
      default:
        return ''
    }
  })()
  const min = n('minSubtotal') ? `від ${formatUAH(n('minSubtotal'))}` : ''
  const trigger =
    v('trigger') === 'automatic' ? 'автоматично' : `код ${String(v('code') ?? '') || '…'}`
  const allows = ['combinesWith.product', 'combinesWith.order', 'combinesWith.shipping'].map(
    (k) => f[k]?.value !== false,
  )
  const names = ['товарними', 'на замовлення', 'доставкою']
  const combines = allows.every(Boolean)
    ? 'поєднується з усіма'
    : allows.some(Boolean)
      ? `поєднується лише з: ${names.filter((_, i) => allows[i]).join(', ')}`
      : 'не поєднується з іншими'
  const who =
    v('eligibility') === 'firstOrder'
      ? 'лише перше замовлення'
      : v('eligibility') === 'loggedIn'
        ? 'зареєстрованим'
        : ''
  const dates = [
    v('startsAt') ? `з ${dateUk(v('startsAt'))}` : '',
    v('endsAt') ? `до ${dateUk(v('endsAt'))}` : '',
  ]
    .filter(Boolean)
    .join(' ')
  const parts = [benefit, min, trigger, who, combines, dates].filter(Boolean)
  const off = v('active') === false

  return (
    <div className={`dsc-summary${off ? ' is-off' : ''}`}>
      <p className="dsc-label">Зведення</p>
      <p className="dsc-summary__text">{parts.join(' · ')}</p>
      {off && <p className="dsc-summary__off">Знижка вимкнена</p>}
    </div>
  )
}
