// Cookie consent banner (the theme's cookie-banner): a card at the bottom left (a sheet across the bottom on
// phones) with the heading and text from the Promo global and «Прийняти» / «Відхилити» / «Налаштування».
// «Налаштування» shows a switch per purpose (Аналітика, Маркетинг, Уподобання) and «Зберегти вибір».
// The choice is kept in localStorage (`bh-cookie-consent`) and a `cookie_consent` cookie (for the server, one
// year), and announced with a `cookie-consent` window event. Hidden until there is no saved choice; any
// CookieSettingsLink (the footer's «Налаштування cookie») opens it again with the preferences shown.
// Not modal: the page stays usable. Uses utilities/useBrowser (mounted, the saved choice).
'use client'

import React, { useEffect, useId, useState } from 'react'

import { cn } from '@/utilities/cn'
import { useMounted, useStored } from '@/utilities/useBrowser'

export type CookieConsent = {
  analytics: boolean
  marketing: boolean
  preferences: boolean
  at: number
}

const KEY = 'bh-cookie-consent'
const OPEN_EVENT = 'cookie-banner:open'
const PURPOSES = [
  {
    key: 'analytics',
    title: 'Аналітика',
    text: 'Як користуються магазином, щоб ми його покращували.',
  },
  {
    key: 'marketing',
    title: 'Маркетинг',
    text: 'Реклама, яка вам підходить, тут і на інших сайтах.',
  },
  { key: 'preferences', title: 'Уподобання', text: 'Запам’ятовує ваш вибір, наприклад країну.' },
] as const
type Purpose = (typeof PURPOSES)[number]['key']

/** The saved choice, or null when the visitor hasn't decided yet. */
export function readCookieConsent(): CookieConsent | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as CookieConsent) : null
  } catch {
    return null
  }
}

function saveConsent(choice: Omit<CookieConsent, 'at'>) {
  const value: CookieConsent = { ...choice, at: Date.now() }
  try {
    localStorage.setItem(KEY, JSON.stringify(value))
  } catch {
    // storage blocked: the cookie below still keeps it
  }
  const flags = PURPOSES.map((p) => `${p.key}:${value[p.key] ? 1 : 0}`).join(',')
  document.cookie = `cookie_consent=${flags}; Max-Age=31536000; Path=/; SameSite=Lax`
  window.dispatchEvent(new CustomEvent('cookie-consent', { detail: value }))
}

/** A footer link-styled button that reopens the banner. */
export function CookieSettingsLink({ className }: { className?: string }) {
  return (
    <button
      className={className}
      onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))}
      type="button"
    >
      Налаштування cookie
    </button>
  )
}

type Props = { heading?: string | null; text?: string | null }

export function CookieBanner({ heading, text }: Props) {
  // 'auto': shown in the browser while there is no saved choice; then the visitor's own open / close
  const [shown, setShown] = useState<'auto' | 'open' | 'closed'>('auto')
  const mounted = useMounted()
  const undecided = useStored(KEY) === null
  const open = shown === 'open' || (shown === 'auto' && mounted && undecided)
  const [manage, setManage] = useState(false)
  const [choice, setChoice] = useState<Record<Purpose, boolean>>({
    analytics: false,
    marketing: false,
    preferences: false,
  })
  const id = useId()

  useEffect(() => {
    const reopen = () => {
      const current = readCookieConsent()
      if (current)
        setChoice({
          analytics: current.analytics,
          marketing: current.marketing,
          preferences: current.preferences,
        })
      setManage(true)
      setShown('open')
    }
    window.addEventListener(OPEN_EVENT, reopen)
    return () => window.removeEventListener(OPEN_EVENT, reopen)
  }, [])

  if (!open) return null

  const decide = (value: Record<Purpose, boolean>) => {
    saveConsent(value)
    setShown('closed')
    setManage(false)
  }
  const btn =
    'inline-flex h-10 items-center justify-center rounded-[var(--radius)] px-4 text-sm font-medium transition-colors'

  return (
    <section
      aria-labelledby={`${id}-title`}
      className="fixed right-4 bottom-4 left-4 z-40 grid max-h-[calc(100dvh-2rem)] gap-4 overflow-y-auto rounded-[var(--radius)] border bg-background p-6 shadow-[0_20px_50px_-15px_rgb(0_0_0/0.3)] animate-in fade-in slide-in-from-bottom-4 duration-500 motion-reduce:animate-none sm:right-auto sm:w-[420px]"
      data-section="cookie-banner"
    >
      <div className="grid gap-1.5">
        <h2 className="text-lg leading-tight" id={`${id}-title`}>
          {heading || 'Ми використовуємо cookie'}
        </h2>
        {text && <p className="text-sm text-muted-foreground">{text}</p>}
      </div>

      {manage && (
        <div className="grid gap-3 border-y py-3">
          {PURPOSES.map((p) => (
            <label key={p.key} className="flex cursor-pointer items-start gap-3">
              <input
                checked={choice[p.key]}
                className="peer sr-only"
                onChange={(e) => setChoice((c) => ({ ...c, [p.key]: e.target.checked }))}
                role="switch"
                type="checkbox"
              />
              <span
                aria-hidden
                className={cn(
                  'relative mt-0.5 h-6 w-10 shrink-0 rounded-full bg-input transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-primary peer-focus-visible:ring-offset-2',
                  'after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition-transform motion-reduce:after:transition-none',
                  choice[p.key] && 'bg-primary after:translate-x-4',
                )}
              />
              <span className="grid">
                <span className="text-sm font-medium text-heading">{p.title}</span>
                <span className="text-xs text-muted-foreground">{p.text}</span>
              </span>
            </label>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {manage ? (
          <button
            className={cn(btn, 'bg-primary text-primary-foreground hover:bg-primary-hover')}
            onClick={() => decide(choice)}
            type="button"
          >
            Зберегти вибір
          </button>
        ) : (
          <button
            className={cn(btn, 'bg-primary text-primary-foreground hover:bg-primary-hover')}
            onClick={() => decide({ analytics: true, marketing: true, preferences: true })}
            type="button"
          >
            Прийняти
          </button>
        )}
        <button
          className={cn(btn, 'border bg-card text-heading hover:border-primary hover:text-primary')}
          onClick={() => decide({ analytics: false, marketing: false, preferences: false })}
          type="button"
        >
          Відхилити
        </button>
        {!manage && (
          <button
            aria-expanded={manage}
            className="text-sm text-heading underline underline-offset-4 hover:text-primary"
            onClick={() => setManage(true)}
            type="button"
          >
            Налаштування
          </button>
        )}
      </div>
    </section>
  )
}
