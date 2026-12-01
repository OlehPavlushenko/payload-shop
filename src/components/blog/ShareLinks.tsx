'use client'
// Share row under an article like the theme's main-article__share: «Поділитися», round outline buttons for
// Facebook, Telegram, Pinterest (new tab) and «Копіювати посилання» (Clipboard API; the icon swaps to a
// check in place and a screen-reader status says it is copied). Uses React only; inline SVG icons.
import React, { useState } from 'react'

type Props = { url: string; title: string; image?: string }

const btn =
  'inline-flex size-10 items-center justify-center rounded-full border border-input text-heading transition-colors hover:border-heading hover:bg-muted'

export function ShareLinks({ url, title, image }: Props) {
  const [copied, setCopied] = useState(false)
  const u = encodeURIComponent(url)
  const t = encodeURIComponent(title)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* no clipboard access: nothing to do */
    }
  }

  return (
    <div className="mt-12 flex flex-wrap items-center gap-2 border-t pt-6">
      <span className="me-2 text-sm font-semibold text-heading">Поділитися</span>
      <a
        aria-label="Facebook"
        className={btn}
        href={`https://www.facebook.com/sharer/sharer.php?u=${u}`}
        rel="noopener"
        target="_blank"
      >
        <svg aria-hidden className="size-[18px]" fill="currentColor" viewBox="0 0 24 24">
          <path d="M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.5V4.4c-.3 0-1.2-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.8v2.4H8v3h2.6V21h2.9Z" />
        </svg>
      </a>
      <a
        aria-label="Telegram"
        className={btn}
        href={`https://t.me/share/url?url=${u}&text=${t}`}
        rel="noopener"
        target="_blank"
      >
        <svg
          aria-hidden
          className="size-[18px]"
          fill="none"
          stroke="currentColor"
          strokeLinejoin="round"
          strokeWidth="1.6"
          viewBox="0 0 24 24"
        >
          <path d="M21 4 3 11l6 2.5M21 4l-3 16-6.5-5M21 4 9 13.5m0 0V19l2.5-4" />
        </svg>
      </a>
      <a
        aria-label="Pinterest"
        className={btn}
        href={`https://pinterest.com/pin/create/button/?url=${u}&description=${t}${image ? `&media=${encodeURIComponent(image)}` : ''}`}
        rel="noopener"
        target="_blank"
      >
        <svg
          aria-hidden
          className="size-[18px]"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="1.6"
          viewBox="0 0 24 24"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M10.5 9.8c.4-1.3 1.4-2 2.6-2 1.6 0 2.7 1.2 2.7 2.8 0 2-1.2 3.5-2.8 3.5-.8 0-1.4-.5-1.6-1.1M11.6 12 10 20" />
        </svg>
      </a>
      <button aria-label="Копіювати посилання" className={btn} onClick={copy} type="button">
        {copied ? (
          <svg
            aria-hidden
            className="size-[18px] text-primary"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            viewBox="0 0 24 24"
          >
            <path d="m5 12.5 4.5 4.5L19 7.5" />
          </svg>
        ) : (
          <svg
            aria-hidden
            className="size-[18px]"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.6"
            viewBox="0 0 24 24"
          >
            <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
          </svg>
        )}
      </button>
      <span aria-live="polite" className="sr-only" role="status">
        {copied ? 'Посилання скопійовано' : ''}
      </span>
    </div>
  )
}
