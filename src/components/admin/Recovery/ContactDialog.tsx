// «Подзвонити» window of a «Незавершені» row (./RecoveryActions): the number with a QR code to dial from the
// manager's phone (tel: on touch screens), Viber / Telegram / WhatsApp, a ready message with the buyer's link (copy or
// e-mail), «Як пройшла розмова?» (no answer, call later, agreed, declined + why, a comment) and earlier calls
// (lib/checkout/contactLog). Saves through POST /api/checkout-drafts/:id/handle or /api/orders/:id/manage.
'use client'

import { words } from '@/features/words'
import { toast } from '@payloadcms/ui'
import qrcode from 'qrcode-generator'
import React, { useMemo, useState } from 'react'

import {
  CONTACT_OUTCOMES,
  DECLINE_REASONS,
  type ContactEntry,
  type ContactOutcome,
} from '@/lib/checkout/contactLog'
import { kyivTime } from '@/lib/admin/format'
import { tryApi } from '@/utilities/api'
import { useMediaQuery } from '@/utilities/useBrowser'

export type Props = {
  kind: 'draft' | 'order'
  docId: number
  open: boolean
  name: string
  firstName: string
  phone: string
  email: string
  items: string
  link: string
  reason: string
  refLabel: string
  log: ContactEntry[]
}

const SHOP = words.brand
const when = (s: string) => kyivTime(s, 'long')
const soon = (h: number) => new Date(Date.now() + h * 36e5)
const tomorrow10 = () => {
  const d = new Date()
  d.setDate(d.getDate() + 1)
  d.setHours(10, 0, 0, 0)
  return d
}
// <input type="datetime-local"> value in local time
const local = (d: Date) =>
  new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16)

function Qr({ text }: { text: string }) {
  const svg = useMemo(() => {
    const q = qrcode(0, 'M')
    q.addData(text)
    q.make()
    return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true })
  }, [text])
  return (
    <span
      aria-label="QR-код номера"
      className="contact__qr"
      dangerouslySetInnerHTML={{ __html: svg }}
      role="img"
    />
  )
}

export const post = (kind: Props['kind'], docId: number, body: object) =>
  tryApi(
    kind === 'draft' ? `/api/checkout-drafts/${docId}/handle` : `/api/orders/${docId}/manage`,
    body,
  )

export function ContactDialog({
  dialog,
  copy,
  onSaved,
  ...p
}: Props & {
  dialog: React.RefObject<HTMLDialogElement | null>
  copy: (t: string, w: string) => void
  onSaved: () => void
}) {
  const digits = p.phone.replace(/\D/g, '')
  // Known only in the browser: false on the server and in hydration, then the real answer (no React #418)
  const touch = useMediaQuery('(pointer: coarse)')
  const first = p.firstName
  const firstItem = p.items.split(', ')[0]?.replace(/ × \d+$/, '')
  const message =
    p.reason === 'card_failed' || p.reason === 'not_paid'
      ? `Вітаємо${first ? `, ${first}` : ''}! Бачимо, що оплата вашого замовлення в ${SHOP} не завершилась. Можна спробувати ще раз або оплатити при отриманні: ${p.link}`
      : `Вітаємо${first ? `, ${first}` : ''}! Ви не завершили замовлення в ${SHOP}${firstItem ? ` (${firstItem}${p.items.includes(', ') ? ' та ін.' : ''})` : ''}. Кошик і ваші дані вже збережені, залишилося підтвердити: ${p.link}`
  const mail = `mailto:${p.email}?${new URLSearchParams({ subject: `Ваше замовлення в ${SHOP}`, body: message }).toString().replace(/\+/g, '%20')}`

  const [o, setO] = useState<ContactOutcome | ''>('')
  const [at, setAt] = useState(local(soon(1)))
  const [why, setWhy] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const close = () => dialog.current?.close()
  async function save() {
    if (!o) return
    setBusy(true)
    setErr('')
    const text = [o === 'declined' && why ? `Причина: ${why}` : '', note.trim()]
      .filter(Boolean)
      .join('. ')
    const contact = {
      outcome: o,
      note: text,
      until: o === 'later' ? new Date(at).toISOString() : undefined,
    }
    const d = await post(
      p.kind,
      p.docId,
      p.kind === 'draft' ? { contact } : { action: 'recoveryContact', contact },
    )
    setBusy(false)
    if (!d.ok) return setErr(d.message || 'Не вдалося зберегти')
    toast.success(o === 'later' ? 'Заплановано' : 'Збережено')
    setO('')
    setNote('')
    setWhy('')
    close()
    onSaved()
  }

  const chip = (on: boolean) => `contact__chip${on ? ' is-on' : ''}`

  return (
    <dialog
      aria-label={`Звʼязатися: ${p.name || p.phone || p.email}`}
      className="contact"
      onClick={(e) => e.target === e.currentTarget && close()}
      ref={dialog}
    >
      <div className="contact__box">
        <header className="contact__head">
          <h2>
            {p.name || 'Покупець'} <span>· {p.refLabel}</span>
          </h2>
          <button aria-label="Закрити" className="contact__x" onClick={close} type="button">
            ×
          </button>
        </header>

        {digits ? (
          <>
            {touch ? (
              <div className="contact__call">
                <b className="contact__num">{p.phone}</b>
                <a className="op-btn op-btn--primary" href={`tel:+${digits}`}>
                  Подзвонити
                </a>
              </div>
            ) : (
              <div className="contact__phone">
                <Qr text={`tel:+${digits}`} />
                <div>
                  <b className="contact__num">{p.phone}</b>
                  <p className="contact__hint">
                    Наведіть камеру телефона на код: він одразу набере номер. Або скопіюйте номер.
                  </p>
                  <button
                    className="op-btn op-btn--ghost"
                    onClick={() => copy(p.phone, 'Номер')}
                    type="button"
                  >
                    Скопіювати номер
                  </button>
                </div>
              </div>
            )}
            <div className="contact__apps">
              <span className="contact__hint">Написати в месенджер:</span>
              <div className="contact__row">
                <a className="op-btn op-btn--ghost" href={`viber://chat?number=%2B${digits}`}>
                  Viber
                </a>
                <a
                  className="op-btn op-btn--ghost"
                  href={`https://t.me/+${digits}`}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  Telegram
                </a>
                <a
                  className="op-btn op-btn--ghost"
                  href={`https://wa.me/${digits}?text=${encodeURIComponent(message)}`}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  WhatsApp
                </a>
              </div>
            </div>
          </>
        ) : (
          <p className="contact__hint">Телефону немає: покупець залишив лише email.</p>
        )}

        <div className="contact__msg">
          <span className="contact__hint">Готове повідомлення з посиланням на кошик:</span>
          <p>{message}</p>
          <div className="contact__row">
            <button
              className="op-btn op-btn--ghost"
              onClick={() => copy(message, 'Текст')}
              type="button"
            >
              Скопіювати текст
            </button>
            {p.email && (
              <a className="op-btn op-btn--ghost" href={mail}>
                Надіслати на {p.email}
              </a>
            )}
          </div>
        </div>

        <div className="contact__out">
          <span className="contact__hint">Як пройшла розмова?</span>
          <div aria-label="Результат" className="contact__row" role="group">
            {(Object.keys(CONTACT_OUTCOMES) as ContactOutcome[]).map((k) => (
              <button
                aria-pressed={o === k}
                className={chip(o === k)}
                key={k}
                onClick={() => setO(o === k ? '' : k)}
                type="button"
              >
                {CONTACT_OUTCOMES[k]}
              </button>
            ))}
          </div>
          {o === 'later' && (
            <div className="contact__row">
              {(
                [
                  ['Через годину', soon(1)],
                  ['Через 3 год', soon(3)],
                  ['Завтра о 10:00', tomorrow10()],
                ] as [string, Date][]
              ).map(([t, d]) => (
                <button
                  aria-pressed={at === local(d)}
                  className={chip(at === local(d))}
                  key={t}
                  onClick={() => setAt(local(d))}
                  type="button"
                >
                  {t}
                </button>
              ))}
              <input
                aria-label="Коли передзвонити"
                className="contact__input"
                onChange={(e) => setAt(e.target.value)}
                type="datetime-local"
                value={at}
              />
            </div>
          )}
          {o === 'declined' && (
            <div aria-label="Причина" className="contact__row" role="group">
              {DECLINE_REASONS.map((w) => (
                <button
                  aria-pressed={why === w}
                  className={chip(why === w)}
                  key={w}
                  onClick={() => setWhy(why === w ? '' : w)}
                  type="button"
                >
                  {w}
                </button>
              ))}
            </div>
          )}
          {o && (
            <>
              <input
                aria-label="Коментар"
                className="contact__input"
                onChange={(e) => setNote(e.target.value)}
                placeholder="Коментар (необовʼязково)"
                value={note}
              />
              <div className="contact__row">
                <button
                  className="op-btn op-btn--primary"
                  disabled={busy}
                  onClick={save}
                  type="button"
                >
                  {busy ? 'Зберігаємо…' : 'Зберегти'}
                </button>
                {(o === 'agreed' || o === 'declined') && (
                  <span className="contact__hint">Рядок буде позначено опрацьованим</span>
                )}
                {o === 'later' && (
                  <span className="contact__hint">До цього часу рядок буде в «Заплановані»</span>
                )}
              </div>
            </>
          )}
          {err && (
            <p className="contact__err" role="alert">
              {err}
            </p>
          )}
        </div>

        {p.log.length > 0 && (
          <div className="contact__log">
            <span className="contact__hint">Історія дзвінків ({p.log.length})</span>
            <ol>
              {[...p.log].reverse().map((x, i) => (
                <li key={i}>
                  <b>{CONTACT_OUTCOMES[x.outcome]}</b>
                  {x.until && ` · на ${when(x.until)}`}
                  <small>
                    {when(x.at)}
                    {x.note && ` · ${x.note}`}
                  </small>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </dialog>
  )
}
