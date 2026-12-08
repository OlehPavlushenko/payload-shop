// The «Запросіть друга» share card: «Ваше посилання» in a read-only field with «Копіювати» (Clipboard API, the
// label swaps to «Скопійовано» in place), coloured buttons for Telegram, Viber, WhatsApp and Facebook, and a QR
// code (qrcode-generator) to show from the phone. The link is the block's own or this page's address (read after
// mount; the field and the QR keep their size meanwhile, so nothing jumps). Phones: «Копіювати» under the field.
// Client component; lucide icons.
'use client'

import { Check, Copy, QrCode } from 'lucide-react'
import qrcode from 'qrcode-generator'
import React, { useEffect, useMemo, useState } from 'react'

import { cn } from '@/utilities/cn'

type Props = {
  link?: string | null
  shareText?: string | null
  note?: string | null
  onBand?: boolean
}

export function ShareCard({ link, shareText, note, onBand }: Props) {
  const [url, setUrl] = useState(link?.trim() || '')
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the page address exists only in the browser
    if (!link?.trim()) setUrl(window.location.origin + window.location.pathname)
  }, [link])

  const qr = useMemo(() => {
    if (!url) return ''
    const q = qrcode(0, 'M')
    q.addData(url)
    q.make()
    return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true })
  }, [url])

  const text = shareText?.trim() || ''
  const u = encodeURIComponent(url)
  const withText = encodeURIComponent(text ? `${text} ${url}` : url)
  const targets = [
    {
      label: 'Telegram',
      href: `https://t.me/share/url?url=${u}${text ? `&text=${encodeURIComponent(text)}` : ''}`,
      className: 'bg-[#229ED9] hover:bg-[#1b8cc2]',
    },
    {
      label: 'Viber',
      href: `viber://forward?text=${withText}`,
      className: 'bg-[#7360F2] hover:bg-[#5f4dde]',
    },
    {
      label: 'WhatsApp',
      href: `https://wa.me/?text=${withText}`,
      className: 'bg-[#25D366] hover:bg-[#1fb957]',
    },
    {
      label: 'Facebook',
      href: `https://www.facebook.com/sharer/sharer.php?u=${u}`,
      className: 'bg-[#1877F2] hover:bg-[#1466d6]',
    },
  ]

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* no clipboard access: the field can still be selected by hand */
    }
  }

  return (
    <div
      className={cn(
        'grid grid-cols-1 gap-6 rounded-[calc(var(--radius)*2)] bg-card p-5 md:p-8',
        onBand
          ? 'shadow-[0_16px_40px_-28px_rgb(28_42_29/0.45)]'
          : 'border shadow-[0_16px_40px_-32px_rgb(28_42_29/0.4)]',
      )}
    >
      <div className="grid gap-2">
        <label className="text-sm font-semibold text-heading" htmlFor="invite-link">
          Посилання для друга
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            className="h-11 w-full min-w-0 rounded-[var(--radius)] border sm:w-auto sm:flex-1 bg-muted/50 px-3 text-sm text-foreground"
            id="invite-link"
            onFocus={(e) => e.currentTarget.select()}
            readOnly
            value={url}
          />
          <button
            className="inline-flex h-11 w-full shrink-0 items-center sm:w-[150px] justify-center gap-2 rounded-[var(--btn-radius)] bg-heading px-4 text-sm font-semibold text-background transition-colors hover:bg-primary"
            onClick={copy}
            type="button"
          >
            {copied ? (
              <Check aria-hidden className="size-4" />
            ) : (
              <Copy aria-hidden className="size-4" />
            )}
            {copied ? 'Скопійовано' : 'Копіювати'}
          </button>
        </div>
        <span aria-live="polite" className="sr-only">
          {copied ? 'Посилання скопійовано' : ''}
        </span>
      </div>

      <div className="grid gap-2">
        <p className="text-sm font-semibold text-heading">Надіслати в месенджер</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {targets.map((t) => (
            <a
              className={cn(
                'inline-flex h-11 items-center justify-center rounded-full px-3 text-sm font-semibold text-white transition-colors',
                t.className,
              )}
              href={t.href}
              key={t.label}
              rel="noopener"
              target="_blank"
            >
              {t.label}
            </a>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-4 rounded-[calc(var(--radius)*1.4)] bg-secondary/70 p-4">
        <span
          aria-label="QR-код посилання"
          className="grid size-24 shrink-0 place-items-center rounded-[var(--radius)] bg-white p-2 [&_svg]:size-full"
          dangerouslySetInnerHTML={qr ? { __html: qr } : undefined}
          role="img"
        />
        <div className="grid gap-1">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-heading">
            <QrCode aria-hidden className="size-4 text-primary" /> Покажіть QR-код
          </p>
          <p className="text-[13px] leading-5 text-muted-foreground">
            Друг наводить камеру телефону — і одразу відкриває сторінку.
          </p>
        </div>
      </div>

      {note && <p className="text-[13px] leading-5 text-muted-foreground">{note}</p>}
    </div>
  )
}
