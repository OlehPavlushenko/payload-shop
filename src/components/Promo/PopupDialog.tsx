// Modal shell for the promo popup and the spin wheel: a native <dialog> opened with showModal(), so focus
// stays inside and the page behind is inert; Esc, the round close button and a click on the backdrop close
// it. Fades/zooms in (not for reduced-motion users). The page behind doesn't scroll while it is open. Plain React +
// Tailwind (tw-animate-css).
'use client'

import { X } from 'lucide-react'
import React, { useEffect, useRef } from 'react'

import { cn } from '@/utilities/cn'

type Props = {
  open: boolean
  onClose: () => void
  labelledBy: string
  className?: string
  children: React.ReactNode
}

export function PopupDialog({ open, onClose, labelledBy, className, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const content = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) {
      d.showModal()
      // Focus the content, not the close button (which would show its focus ring), like the theme.
      content.current?.focus()
    }
    if (!open && d.open) d.close()
  }, [open])

  // A modal <dialog> doesn't stop the page behind it from scrolling (and Windows then shows two scrollbars):
  // lock it while open; the vanished scrollbar's width goes to the body's right padding, so the page doesn't shift
  // and the dimmed backdrop still covers the whole window
  useEffect(() => {
    if (!open) return
    const html = document.documentElement
    const body = document.body
    const bar = innerWidth - html.clientWidth
    const was = { overflow: html.style.overflow, padding: body.style.paddingRight }
    html.style.overflow = 'hidden'
    if (bar > 0) body.style.paddingRight = `${bar}px`
    return () => {
      html.style.overflow = was.overflow
      body.style.paddingRight = was.padding
    }
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      className={cn(
        'm-auto max-h-[92dvh] overflow-y-auto overscroll-contain rounded-[24px] bg-background p-0 text-foreground shadow-[0_30px_80px_rgb(0_0_0/0.3)] backdrop:bg-[rgb(20_30_20/0.55)] backdrop:backdrop-blur-[2px]',
        'open:animate-in open:fade-in open:zoom-in-95 open:duration-300 motion-reduce:open:animate-none',
        className,
      )}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      {open && (
        <>
          <button
            aria-label="Закрити"
            className="absolute top-3 right-3 z-10 flex size-10 items-center justify-center rounded-full bg-muted text-heading transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
            onClick={onClose}
            type="button"
          >
            <X className="size-5" strokeWidth={1.8} />
          </button>
          <div ref={content} tabIndex={-1} className="outline-none">
            {children}
          </div>
        </>
      )}
    </dialog>
  )
}

/** The dashed code chip both popups show after a win / sign-up; click copies the code. */
export function CodeChip({ code, tone = 'sale' }: { code: string; tone?: 'sale' }) {
  const [copied, setCopied] = React.useState(false)
  return (
    <button
      className={cn(
        'flex w-full items-center justify-between gap-3 rounded-[14px] border-2 border-dashed px-4 py-3 text-left',
        tone === 'sale' && 'border-sale bg-sale/5',
      )}
      onClick={() => {
        navigator.clipboard?.writeText(code).then(
          () => setCopied(true),
          () => {},
        )
      }}
      title="Скопіювати"
      type="button"
    >
      <span className="text-[clamp(17px,5vw,22px)] font-extrabold tracking-[0.06em] whitespace-nowrap text-heading">
        {code}
      </span>
      <small className="text-xs text-muted-foreground" aria-live="polite">
        {copied ? 'скопійовано' : 'копіювати'}
      </small>
    </button>
  )
}
