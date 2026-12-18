'use client'
// The admin's own «are you sure?» window instead of the browser's grey window.confirm: askConfirm({ title, text,
// ok, cancel, danger }) opens a native <dialog> in the op-dialog look (ui/controls.scss: rounded box, dimmed page,
// light and dark) and resolves true on the main button, false on «Скасувати», «×», Esc or a click outside.
// Mounted into its own node on document.body for its lifetime (react-dom/client createRoot), so any handler can await it.
import React, { useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'

import './controls.scss'

export type AskOptions = {
  title: string
  /** One or two sentences under the title */
  text?: string
  /** The main button (default «Так») */
  ok?: string
  /** The other button (default «Скасувати») */
  cancel?: string
  /** A destructive step: the main button in the error colour */
  danger?: boolean
}

function ConfirmBox({ o, done }: { o: AskOptions; done: (ok: boolean) => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const okButton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    dialog.current?.showModal()
    okButton.current?.focus()
  }, [])
  return (
    <dialog
      aria-label={o.title}
      className="op-dialog op-confirm"
      onCancel={(e) => {
        e.preventDefault()
        done(false)
      }}
      onClick={(e) => e.target === e.currentTarget && done(false)}
      ref={dialog}
    >
      <div className="op-dialog__box">
        <header className="op-dialog__head">
          <h2>{o.title}</h2>
          <button
            aria-label="Закрити"
            className="op-dialog__x"
            onClick={() => done(false)}
            type="button"
          >
            ×
          </button>
        </header>
        {/* line breaks in the text are kept (a list of what changes) */}
        {o.text && (
          <p className="op-note" style={{ whiteSpace: 'pre-line' }}>
            {o.text}
          </p>
        )}
        <div className="op-row op-dialog__foot">
          <button className="op-btn op-btn--ghost" onClick={() => done(false)} type="button">
            {o.cancel ?? 'Скасувати'}
          </button>
          <button
            className={`op-btn ${o.danger ? 'op-btn--danger' : 'op-btn--primary'}`}
            onClick={() => done(true)}
            ref={okButton}
            type="button"
          >
            {o.ok ?? 'Так'}
          </button>
        </div>
      </div>
    </dialog>
  )
}

/** Asks in the admin's own window; true = the main button. */
export function askConfirm(o: AskOptions): Promise<boolean> {
  return new Promise((resolve) => {
    const host = document.createElement('div')
    document.body.append(host)
    const root = createRoot(host)
    const done = (ok: boolean) => {
      root.unmount()
      host.remove()
      resolve(ok)
    }
    root.render(<ConfirmBox done={done} o={o} />)
  })
}
