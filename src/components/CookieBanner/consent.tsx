// The cookie choice itself, light enough for every page (components/CookieBanner/Banner is the card, loaded on
// demand): the type, where it is kept (localStorage `bh-cookie-consent` + a `cookie_consent` cookie for the server),
// readCookieConsent / saveConsent (announced with a `cookie-consent` window event), the purposes and the footer's
// «Налаштування cookie» button (CookieSettingsLink, an `cookie-banner:open` event).
'use client'

import React from 'react'

export type CookieConsent = {
  analytics: boolean
  marketing: boolean
  preferences: boolean
  at: number
}

export const KEY = 'bh-cookie-consent'
export const OPEN_EVENT = 'cookie-banner:open'
export const PURPOSES = [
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
export type Purpose = (typeof PURPOSES)[number]['key']

/** The saved choice, or null when the visitor hasn't decided yet. */
export function readCookieConsent(): CookieConsent | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as CookieConsent) : null
  } catch {
    return null
  }
}

export function saveConsent(choice: Omit<CookieConsent, 'at'>) {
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
