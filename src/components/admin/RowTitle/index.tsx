// Row titles for the Header / Footer arrays instead of «Пункт меню 01»: a link's text (and its address, muted), a
// column's heading, an announcement's or a running line's text, a search term, a social network with its address; a menu item that
// takes its dropdown from the category tree says so. Also the product's «Блоки сторінки» lines, actives (name) and FAQ
// (question), cut to one line. Client component on Payload's useRowLabel.
'use client'

import { useRowLabel } from '@payloadcms/ui'
import React from 'react'

type Row = {
  link?: { label?: string | null; url?: string | null; type?: string | null } | null
  heading?: string | null
  text?: string | null
  term?: string | null
  title?: string | null
  name?: string | null
  question?: string | null
  platform?: string | null
  url?: string | null
  autoChildren?: boolean | null
  children?: unknown[] | null
}

const strip = (s: string) => {
  const t = s.replace(/\*/g, '').replace(/\s+/g, ' ').trim()
  return t.length > 90 ? `${t.slice(0, 88).trimEnd()}…` : t
}

const PLATFORMS: Record<string, string> = {
  instagram: 'Instagram',
  facebook: 'Facebook',
  tiktok: 'TikTok',
  youtube: 'YouTube',
  telegram: 'Telegram',
  viber: 'Viber',
  etsy: 'Etsy',
}
const shortUrl = (u: string) => u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')

export function RowTitle() {
  const { data, rowNumber } = useRowLabel<Row>()
  const n = (rowNumber ?? 0) + 1
  const main =
    data?.link?.label ||
    data?.heading ||
    data?.name ||
    data?.question ||
    data?.text ||
    data?.term ||
    data?.title ||
    (data?.platform ? (PLATFORMS[data.platform] ?? data.platform) : '') ||
    ''
  const url =
    data?.link?.type === 'reference'
      ? 'сторінка сайту'
      : data?.link?.url || (data?.platform && data?.url ? shortUrl(data.url) : '')
  const auto =
    data?.link &&
    data?.autoChildren !== false &&
    /^\/catalog\//.test(data.link.url ?? '') &&
    'children' in (data ?? {})
  return (
    <span>
      {main ? strip(main) : `Рядок ${n}`}
      {url ? <span style={{ opacity: 0.5 }}>{` · ${url}`}</span> : null}
      {auto ? <span style={{ opacity: 0.5 }}>{' · підпункти з дерева категорій'}</span> : null}
    </span>
  )
}
