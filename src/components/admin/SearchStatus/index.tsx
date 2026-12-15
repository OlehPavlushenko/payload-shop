// The status panel on top of «Пошукові системи й ШІ» (a UI field): whether IndexNow pings Bing on publish (only on
// the shop's real domain), and links to the files search engines and AI assistants read: robots.txt, sitemap.xml,
// llms.txt and the IndexNow key. Reads /api/globals/search-engines/status (server facts: site address, live or not).
// Uses the shared admin controls (ui/controls.scss).
'use client'

import React, { useEffect, useState } from 'react'

import '../ui/controls.scss'

type State = { site: string; indexNow: boolean; closed: boolean }

export const SearchStatus: React.FC = () => {
  const [s, setS] = useState<State | null>(null)
  useEffect(() => {
    fetch('/api/globals/search-engines/status', { credentials: 'include' })
      .then((r) => r.json())
      .then((d) => d.ok && setS(d))
      .catch(() => {})
  }, [])

  const files = [
    ['robots.txt', '/robots.txt'],
    ['sitemap.xml', '/sitemap.xml'],
    ['llms.txt', '/llms.txt'],
  ]
  return (
    <div style={{ display: 'grid', gap: 10, marginBottom: 24, minHeight: 64 }}>
      <p className="op-row">
        {!s ? (
          <span className="op-badge op-badge--muted">Перевіряємо…</span>
        ) : s.closed ? (
          <span className="op-badge op-badge--warn">
            Магазин закритий — пошуковикам нічого не надсилаємо
          </span>
        ) : s.indexNow ? (
          <span className="op-badge op-badge--good">IndexNow увімкнено</span>
        ) : (
          <span className="op-badge op-badge--muted">IndexNow запрацює на справжньому домені</span>
        )}
        <span className="op-muted">
          Опублікували чи змінили товар, категорію, статтю — адреса за 15 с іде в Bing (а через
          нього в ChatGPT і Copilot). Google бере зміни з sitemap.
        </span>
      </p>
      <p className="op-row op-row--tight">
        {files.map(([label, href]) => (
          <a className="op-chip" href={href} key={href} rel="noreferrer" target="_blank">
            {label} ↗
          </a>
        ))}
      </p>
    </div>
  )
}
