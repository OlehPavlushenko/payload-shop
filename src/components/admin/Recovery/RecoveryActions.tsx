// The actions on one «Незавершені» row (client), like the BioHarmony dashboard's Contact window:
// - «Подзвонити» opens a window (native <dialog>: focus stays inside, Esc closes, the row never moves): the
//   number with a QR code the manager's phone scans to dial (a tel: button on touch screens), Viber / Telegram /
//   WhatsApp, a ready message with the buyer's link (copy, or send by email), then «Як пройшла розмова?» — no
//   answer, call later (in an hour / 3 hours / tomorrow 10:00 / a time: the row moves to «Заплановані»), agreed,
//   declined (why) + a comment; earlier calls listed (lib/checkout/contactLog; POST /api/checkout-drafts/:id/handle
//   { contact } or /api/orders/:id/manage recoveryContact);
// - «Посилання» copies the buyer's link; «Опрацьовано» closes the row at once (toast with «Повернути»);
//   «Повернути в роботу» on handled rows.
// Buttons keep their width whatever their state. Uses qrcode-generator, @payloadcms/ui toast, next/navigation.
'use client'

import { toast } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import qrcode from 'qrcode-generator'
import React, { useMemo, useRef, useState } from 'react'

import {
  CONTACT_OUTCOMES,
  DECLINE_REASONS,
  type ContactEntry,
  type ContactOutcome,
} from '@/lib/checkout/contactLog'
import { kyivTime } from '@/lib/admin/format'

type Props = {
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

const SHOP = 'BioHarmony'
const when = (s: string) => kyivTime(s)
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

async function post(kind: Props['kind'], docId: number, body: object) {
  const r = await fetch(
    kind === 'draft' ? `/api/checkout-drafts/${docId}/handle` : `/api/orders/${docId}/manage`,
    {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    },
  )
  return (await r.json().catch(() => ({}))) as { ok?: boolean; message?: string }
}

export function RecoveryActions(p: Props) {
  const router = useRouter()
  const dialog = useRef<HTMLDialogElement>(null)
  const [busy, setBusy] = useState(false)

  const copy = (text: string, what: string) =>
    navigator.clipboard.writeText(text).then(
      () => toast.success(`${what} скопійовано`),
      () => toast.error('Не вдалося скопіювати'),
    )

  async function mark(reopen = false) {
    setBusy(true)
    const d = await post(
      p.kind,
      p.docId,
      p.kind === 'draft' ? { outcome: 'other', reopen } : { action: 'recoveryHandled', reopen },
    )
    setBusy(false)
    if (!d.ok) return toast.error(d.message || 'Не вдалося')
    if (!reopen) toast.success(`${p.name || 'Покупця'} опрацьовано`)
    router.refresh()
  }

  if (!p.open) {
    return (
      <div className="recovery__actions">
        <button
          className="op-btn op-btn--ghost"
          disabled={busy}
          onClick={() => mark(true)}
          type="button"
        >
          Повернути в роботу
        </button>
      </div>
    )
  }

  return (
    <div className="recovery__actions">
      <button
        className="op-btn op-btn--primary"
        onClick={() => dialog.current?.showModal()}
        type="button"
      >
        {p.phone ? 'Подзвонити' : 'Написати'}
      </button>
      {p.link && (
        <button
          className="op-btn op-btn--ghost"
          onClick={() => copy(p.link, 'Посилання')}
          title="Скопіювати посилання, за яким клієнт продовжить"
          type="button"
        >
          Посилання
        </button>
      )}
      <button
        className="op-btn op-btn--ghost"
        disabled={busy}
        onClick={() => mark()}
        title="Закрити без дзвінка"
        type="button"
      >
        ✓ Опрацьовано
      </button>
      <ContactDialog {...p} copy={copy} dialog={dialog} onSaved={() => router.refresh()} />
    </div>
  )
}

function ContactDialog({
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
  const touch = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches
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
