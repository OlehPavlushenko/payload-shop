'use client'
// The admin's own «are you sure?» window instead of the browser's grey window.confirm: askConfirm({ title, text,
// ok, cancel, danger }) opens a native <dialog> in the op-dialog look (ui/controls.scss: rounded box, dimmed page,
// light and dark) and resolves true on the main button, false on «Скасувати», «×», Esc or a click outside.
// askText({ …, input: { label, value } }) is the same window with one text field (instead of window.prompt): resolves
// the typed text (trimmed), or null on «Скасувати». Mounted into its own node on document.body for its lifetime
// (react-dom/client createRoot), so any handler can await it.
import React, { useEffect, useRef, useState } from 'react'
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

export type AskTextOptions = AskOptions & {
  input: { label: string; value?: string; placeholder?: string; maxLength?: number }
}

function ConfirmBox({
  o,
  done,
}: {
  o: AskOptions & Partial<Pick<AskTextOptions, 'input'>>
  done: (ok: boolean, text?: string) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const okButton = useRef<HTMLButtonElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const [text, setText] = useState(o.input?.value ?? '')
  useEffect(() => {
    dialog.current?.showModal()
    if (field.current) field.current.select()
    else okButton.current?.focus()
  }, [])
  const ok = () => {
    if (o.input && !text.trim()) return field.current?.focus()
    done(true, text.trim())
  }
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
        {o.text && <p className="op-note op-note--lines">{o.text}</p>}
        {o.input && (
          <label className="op-dialog__field">
            <span>{o.input.label}</span>
            <input
              className="op-input"
              maxLength={o.input.maxLength ?? 60}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                // (not while an input method is still composing a word)
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                  e.preventDefault()
                  ok()
                }
              }}
              placeholder={o.input.placeholder}
              ref={field}
              value={text}
            />
          </label>
        )}
        <div className="op-row op-dialog__foot">
          <button className="op-btn op-btn--ghost" onClick={() => done(false)} type="button">
            {o.cancel ?? 'Скасувати'}
          </button>
          <button
            className={`op-btn ${o.danger ? 'op-btn--danger' : 'op-btn--primary'}`}
            disabled={!!o.input && !text.trim()}
            onClick={ok}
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

/** Asks for one line of text in the admin's own window; the trimmed text, or null on «Скасувати». */
export function askText(o: AskTextOptions): Promise<string | null> {
  return new Promise((resolve) => {
    const host = document.createElement('div')
    document.body.append(host)
    const root = createRoot(host)
    const done = (ok: boolean, text?: string) => {
      root.unmount()
      host.remove()
      resolve(ok && text ? text : null)
    }
    root.render(<ConfirmBox done={done} o={o} />)
  })
}
