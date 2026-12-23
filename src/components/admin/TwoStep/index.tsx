// «Вхід із кодом» in a staff member's profile (a UI field of «Користувачі»): turns on the second step of sign-in — the
// QR code for an authenticator app, the first code, then ten spare codes shown once — and turns it off with a code. On
// a colleague's profile the owner sees whether it is on and turns it off when the phone is lost. Rules and endpoints:
// lib/twoStep.server, collections/Users/endpoints. Uses qrcode-generator (drawn here: the key goes to no other site).
'use client'

import { FieldLabel, toast, useAuth, useDocumentInfo } from '@payloadcms/ui'
import qrcode from 'qrcode-generator'
import React, { useMemo, useState } from 'react'

import '../ui/controls.scss'
import './index.scss'
import { longDate } from '@/lib/dates'
import { api, useJson } from '@/utilities/api'

type State = { on: boolean; at: string | null; spare: number }
type Step =
  | { is: 'rest' }
  | { is: 'scan'; secret: string; url: string }
  | { is: 'codes'; codes: string[] }
  | { is: 'ask'; what: 'off' | 'spare' }

function Qr({ text }: { text: string }) {
  const svg = useMemo(() => {
    const q = qrcode(0, 'M')
    q.addData(text)
    q.make()
    return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true })
  }, [text])
  return (
    <span
      aria-label="QR-код для застосунку"
      className="two-step__qr"
      dangerouslySetInnerHTML={{ __html: svg }}
      role="img"
    />
  )
}

export const TwoStep: React.FC = () => {
  const { id } = useDocumentInfo()
  const { user } = useAuth()
  const base = `/api/users/${id}/two-step`
  const { data, reload } = useJson<State>(id ? base : null)
  const [step, setStep] = useState<Step>({ is: 'rest' })
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const own = String(user?.id) === String(id)

  async function run(path: string, body: object, done: (a: { codes?: string[] } & State) => void) {
    setBusy(true)
    try {
      done(await api(`${base}/${path}`, body))
      setCode('')
      setPassword('')
      reload()
    } catch (e) {
      toast.error((e as Error).message)
    }
    setBusy(false)
  }
  const start = () =>
    run('start', {}, (a) =>
      setStep({ is: 'scan', ...(a as unknown as { secret: string; url: string }) }),
    )
  const off = () =>
    run('off', { code }, () => {
      setStep({ is: 'rest' })
      toast.success('Вхід із кодом вимкнено')
    })
  const codeRow = (label: string, send: () => void, danger = false) => (
    <div className="two-step__row">
      <input
        aria-label="Код із застосунку"
        autoComplete="one-time-code"
        className="op-input"
        maxLength={20}
        onChange={(e) => setCode(e.target.value)}
        // Inside the profile's form Enter would save the profile
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return
          e.preventDefault()
          if (code.trim() && !busy) send()
        }}
        placeholder="123456"
        value={code}
      />
      <button
        className={`op-btn ${danger ? 'op-btn--danger' : 'op-btn--primary'}`}
        disabled={busy || !code.trim()}
        onClick={send}
        type="button"
      >
        {label}
      </button>
      <button
        className="op-btn"
        onClick={() => {
          setStep({ is: 'rest' })
          setCode('')
        }}
        type="button"
      >
        Скасувати
      </button>
    </div>
  )

  return (
    <div className="field-type two-step">
      <FieldLabel label="Вхід із кодом" />
      {!data ? (
        <p className="op-muted">Завантажуємо…</p>
      ) : step.is === 'scan' ? (
        <div className="two-step__scan">
          <Qr text={step.url} />
          <ol>
            <li>Встановіть на телефон застосунок з кодами, наприклад Google Authenticator.</li>
            <li>
              Додайте в ньому новий запис і наведіть камеру на QR-код. Якщо камера не працює,
              введіть ключ вручну: <code>{step.secret.replace(/.{4}(?=.)/g, '$& ')}</code>
            </li>
            <li>
              Введіть свій пароль від адмінки й шість цифр, які покаже застосунок:
              <div className="two-step__row">
                <input
                  aria-label="Пароль від адмінки"
                  autoComplete="current-password"
                  className="op-input two-step__password"
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
                  placeholder="Пароль"
                  type="password"
                  value={password}
                />
              </div>
              {codeRow('Увімкнути', () =>
                run('confirm', { secret: step.secret, code, password }, (a) =>
                  setStep({ is: 'codes', codes: a.codes ?? [] }),
                ),
              )}
            </li>
          </ol>
        </div>
      ) : step.is === 'codes' ? (
        <div className="two-step__codes">
          <p className="op-strong">
            Збережіть запасні коди. Показуємо їх один раз: кожен впускає замість телефону один раз.
          </p>
          <ul>
            {step.codes.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
          <div className="two-step__row">
            <button
              className="op-btn"
              onClick={() =>
                navigator.clipboard.writeText(step.codes.join('\n')).then(
                  () => toast.success('Коди скопійовано'),
                  () => toast.error('Не вдалося скопіювати. Перепишіть коди.'),
                )
              }
              type="button"
            >
              Скопіювати
            </button>
            <button
              className="op-btn op-btn--primary"
              onClick={() => setStep({ is: 'rest' })}
              type="button"
            >
              Коди збережено
            </button>
          </div>
        </div>
      ) : step.is === 'ask' ? (
        <>
          <p className="two-step__text">Введіть код із застосунку або один із запасних.</p>
          {step.what === 'off'
            ? codeRow('Вимкнути', off, true)
            : codeRow('Отримати нові коди', () =>
                run('spare', { code }, (a) => setStep({ is: 'codes', codes: a.codes ?? [] })),
              )}
        </>
      ) : data.on ? (
        <>
          <p className="two-step__text">
            Увімкнено{data.at ? ` ${longDate(data.at)}` : ''}.{' '}
            {own
              ? `Запасних кодів: ${data.spare}.`
              : 'Якщо людина втратила телефон і запасні коди, вимкніть — вона увійде лише з паролем.'}
          </p>
          <div className="two-step__row">
            {own ? (
              <>
                <button
                  className="op-btn"
                  onClick={() => setStep({ is: 'ask', what: 'spare' })}
                  type="button"
                >
                  Нові запасні коди
                </button>
                <button
                  className="op-btn"
                  onClick={() => setStep({ is: 'ask', what: 'off' })}
                  type="button"
                >
                  Вимкнути
                </button>
              </>
            ) : (
              <button className="op-btn op-btn--danger" disabled={busy} onClick={off} type="button">
                Вимкнути
              </button>
            )}
          </div>
        </>
      ) : (
        <>
          <p className="two-step__text">
            {own
              ? 'Після пароля адмінка попросить шість цифр із телефону. Тоді навіть викрадений пароль нікого не впустить.'
              : 'Вимкнено. Людина вмикає його сама у своєму профілі.'}
          </p>
          {own && (
            <div className="two-step__row">
              <button
                className="op-btn op-btn--primary"
                disabled={busy}
                onClick={start}
                type="button"
              >
                Увімкнути
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
