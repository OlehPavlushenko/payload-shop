// A one-line pointer inside an admin form to where a setting now lives (admin pass 2026-12-14: the logo and icon in
// «Тема сайту», the popular searches in «Пошук на сайті»): «Логотип та іконка — у редакторі теми →». A ui field's
// Field component; the text and the address come from clientProps { text, href, label }; idParam adds the open
// document's id to the address (pages → the theme editor's page builder on that page). Server component, no hooks.
import React from 'react'

type Props = {
  text?: string
  href?: string
  label?: string
  idParam?: string
  data?: { id?: number | string } | null
}

export function AdminLink({ text, href: base, label, idParam, data }: Props) {
  if (!base) return null
  const id = idParam ? data?.id : undefined
  const href =
    id != null
      ? `${base}${base.includes('?') ? '&' : '?'}${idParam}=${encodeURIComponent(String(id))}`
      : base
  return (
    <p
      style={{
        margin: '0 0 24px',
        padding: '10px 14px',
        borderRadius: 8,
        background: 'var(--theme-elevation-50)',
        fontSize: 13,
      }}
    >
      {text ? `${text} ` : null}
      <a href={href} style={{ fontWeight: 600 }}>
        {label ?? 'Відкрити'} →
      </a>
    </p>
  )
}
