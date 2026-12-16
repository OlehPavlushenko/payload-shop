// Folding of «Готовність до продажів» on the admin home (client part of ./SetupChecklist): the header «Готовність до
// продажів · N з M» is a button. The state lives in the cookie `bh-setup-fold` = «<seen>.<1|0>» (seen: the checklist's
// state `sig` — which items are done — when the owner last looked; 1 = open), which ./SetupChecklist reads on the
// server, so the first byte already has the right state (no jump). Folded by default; opens by itself when the
// checklist changed since `seen`, else stays as the owner left it. The chevron is lucide-react's.
'use client'

import { ChevronRight } from 'lucide-react'
import React, { useEffect, useState } from 'react'

const write = (cookie: string, sig: string, open: boolean) => {
  document.cookie = `${cookie}=${sig}.${open ? 1 : 0}; path=/admin; max-age=31536000; samesite=lax`
}

export function SetupFold({
  cookie,
  sig,
  initialOpen,
  done,
  total,
  children,
}: {
  /** The cookie's name (./SetupChecklist SETUP_FOLD_COOKIE: a client module can't hand a constant to the server) */
  cookie: string
  sig: string
  /** From the cookie on the server (./SetupChecklist setupFoldOpen) */
  initialOpen: boolean
  done: number
  total: number
  children: React.ReactNode
}) {
  const [open, setOpen] = useState(initialOpen)
  // Records what was seen (a first visit, a changed checklist); the shown state stays as rendered
  useEffect(() => {
    write(cookie, sig, initialOpen)
  }, [cookie, sig, initialOpen])
  const toggle = () => {
    write(cookie, sig, !open)
    setOpen(!open)
  }
  return (
    <section className="shop-dash__card shop-dash__setup">
      <h2>
        <button aria-expanded={open} className="shop-dash__fold" onClick={toggle} type="button">
          <ChevronRight
            aria-hidden
            className={`shop-dash__chevron${open ? ' is-open' : ''}`}
            size={16}
          />
          Готовність до продажів
          <span className="shop-dash__count">
            · {done} з {total}
          </span>
          <em>{open ? 'Згорнути' : 'Показати'}</em>
        </button>
      </h2>
      <div className="shop-dash__progress" aria-hidden>
        <i style={{ width: `${(done / total) * 100}%` }} />
      </div>
      {open && children}
    </section>
  )
}
