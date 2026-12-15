// Page switcher for the shop's admin lists (Замовлення, Покупці, Незавершені, the products table in Аналітика):
// «26–50 з 132» on the left, ← 1 2 … 6 → on the right (the current page, its neighbours, the first and the last).
// Links (`href`, server views keep the other query params) or buttons (`onPage`, a list sorted in the browser).
// Plain markup + ./index.scss; works in server and client components.
import React from 'react'

import './index.scss'

type Props = {
  page: number
  perPage: number
  total: number
  /** Address of a page (server views). */
  href?: (page: number) => string
  /** Switch the page in place (client tables). */
  onPage?: (page: number) => void
  /** Shown for an empty list, e.g. «Замовлень немає». */
  empty?: string
}

/** 1 … 4 5 6 … 12: the first, the last and the current page with its neighbours. */
function pageList(page: number, pages: number): (number | null)[] {
  const keep = new Set([1, pages, page - 1, page, page + 1].filter((p) => p >= 1 && p <= pages))
  const out: (number | null)[] = []
  let last = 0
  for (const p of [...keep].sort((a, b) => a - b)) {
    if (p - last > 1) out.push(null)
    out.push(p)
    last = p
  }
  return out
}

export function Pager({ page, perPage, total, href, onPage, empty }: Props) {
  const pages = Math.max(1, Math.ceil(total / perPage))
  const from = total ? (page - 1) * perPage + 1 : 0
  const to = Math.min(total, page * perPage)
  const go = (p: number, label: React.ReactNode, key: string, aria?: string) =>
    href ? (
      <a aria-label={aria} className="admin-pager__btn" href={href(p)} key={key}>
        {label}
      </a>
    ) : (
      <button
        aria-label={aria}
        className="admin-pager__btn"
        key={key}
        onClick={() => onPage?.(p)}
        type="button"
      >
        {label}
      </button>
    )
  return (
    <footer className="admin-pager">
      <span className="admin-pager__count">
        {total ? `${from}–${to} з ${total}` : (empty ?? 'Порожньо')}
      </span>
      {pages > 1 && (
        <nav aria-label="Сторінки" className="admin-pager__pages">
          {page > 1 ? (
            go(page - 1, '←', 'prev', 'Попередня сторінка')
          ) : (
            <span aria-hidden className="admin-pager__btn is-off">
              ←
            </span>
          )}
          {pageList(page, pages).map((p, i) =>
            p === null ? (
              <span aria-hidden className="admin-pager__gap" key={`gap${i}`}>
                …
              </span>
            ) : p === page ? (
              <span aria-current="page" className="admin-pager__btn is-on" key={`p${p}`}>
                {p}
              </span>
            ) : (
              go(p, p, `p${p}`)
            ),
          )}
          {page < pages ? (
            go(page + 1, '→', 'next', 'Наступна сторінка')
          ) : (
            <span aria-hidden className="admin-pager__btn is-off">
              →
            </span>
          )}
        </nav>
      )}
    </footer>
  )
}
