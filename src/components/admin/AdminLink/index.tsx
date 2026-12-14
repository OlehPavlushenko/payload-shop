// A one-line pointer inside an admin form to where a setting now lives (admin pass 2026-12-14: the logo and icon in
// «Тема сайту», the popular searches in «Пошук на сайті»): «Логотип та іконка — у редакторі теми →». A ui field's
// Field component; the text and the address come from clientProps { text, href, label }. Server-safe, no hooks.
import React from 'react'

type Props = { text?: string; href?: string; label?: string }

export function AdminLink({ text, href, label }: Props) {
  if (!href) return null
  return (
    <p style={{ margin: '0 0 24px', padding: '10px 14px', borderRadius: 8, background: 'var(--theme-elevation-50)', fontSize: 13 }}>
      {text ? `${text} ` : null}
      <a href={href} style={{ fontWeight: 600 }}>
        {label ?? 'Відкрити'} →
      </a>
    </p>
  )
}
