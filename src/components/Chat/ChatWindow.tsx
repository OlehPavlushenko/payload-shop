// The site chat window (opened from the floating contact button, components/FloatingContact): a panel above the
// button on desktop (360×520), a full-screen sheet on phones (safe areas kept).
// - First a short form: «Як до вас звертатися», «Телефон або email», the question, a consent line; a hidden
//   honeypot field and the time the form was open go along (bot protection), plus Cloudflare Turnstile when the
//   shop set TURNSTILE_SITE_KEY. The page and the cart go with the first message as context.
// - Then the conversation: bubbles with times, the manager's name, «Зазвичай відповідаємо за …», a note outside
//   working hours; Enter sends, Shift+Enter makes a new line. With «AI-помічник» on (config.ai): «пише…» while it
//   answers (polling every 1.5 s then), [Назва](/products/…) in answers become links, and each answer has «Корисно?»
//   👍 / 👎 (a 👎 calls a manager in; lib/chat.server rateAnswer).
// The thread is kept in this browser (localStorage `bh-chat`: id + token), so a reload continues it. Polls
// /next/chat every 4 s while open and the tab is visible, every 20 s while closed (to show the unread badge).
// State and the talk with the server: ./useChat. Uses lib/chatHours, lib/phone and lucide icons.
'use client'

import { Send, X } from 'lucide-react'
import Script from 'next/script'
import React, { useId } from 'react'

import { formatPhone } from '@/lib/phone'
import type { ChatHours } from '@/lib/chatHours'
import { cn } from '@/utilities/cn'

import { AI_NAME, contactOk, useChat } from './useChat'

export type ChatConfig = ChatHours & {
  greeting: string
  replyTime: string
  turnstileKey?: string | null
  ai?: boolean
}
const time = (s: string) =>
  new Date(s).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })
/** «[Назва](/products/slug)» in an answer → a link (only the site's own paths and https). */
function withLinks(text: string): React.ReactNode {
  const parts = text.split(
    /(\[[^\]\n]{1,120}\]\((?:\/(?!\/)[a-z0-9/_-]{1,120}|https:\/\/[^\s)]{1,300})\))/gi,
  )
  return parts.map((p, i) => {
    const m = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(p)
    return m ? (
      <a className="font-semibold underline underline-offset-2" href={m[2]} key={i}>
        {m[1]}
      </a>
    ) : (
      p
    )
  })
}
const isPhoneInput = (s: string) => /^[\s(]*[+\d]/.test(s)
const contactHint = (s: string) =>
  isPhoneInput(s)
    ? 'Телефон: +380 XX XXX XX XX'
    : s.includes('@')
      ? 'Пошта: name@mail.com'
      : 'Телефон або пошта'

declare global {
  interface Window {
    bhTurnstile?: (token: string) => void
  }
}

export function ChatWindow({
  open,
  onClose,
  onUnread,
  config,
}: {
  open: boolean
  onClose: () => void
  onUnread: (n: number) => void
  config: ChatConfig
}) {
  const titleId = useId()
  const {
    busy,
    contactLeft,
    error,
    form,
    list,
    panel,
    rate,
    saved,
    send,
    setContactLeft,
    setForm,
    setText,
    start,
    text,
    thread,
    touched,
    typing,
    working,
  } = useChat({ open, onClose, onUnread, config })
  const bad = (ok: boolean) => touched && !ok
  const field =
    'h-11 w-full rounded-lg border bg-background px-3 text-[16px] text-heading outline-none placeholder:text-muted-foreground focus:border-primary aria-invalid:border-destructive'

  return (
    <div
      aria-labelledby={titleId}
      aria-modal="false"
      // An open chat counts as an open dialog: the promo popup and the spin wheel wait (Promo/usePopupTrigger)
      className={cn(
        'fixed z-46 flex flex-col overflow-hidden bg-card shadow-[0_24px_60px_-18px_rgb(20_40_20/0.5)] transition-[opacity,transform] duration-200 motion-reduce:transition-none',
        'inset-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] sm:inset-auto sm:right-[max(16px,env(safe-area-inset-right))] sm:bottom-23 sm:h-[min(590px,calc(100dvh-120px))] sm:w-90 sm:rounded-[calc(var(--radius)*1.4)] sm:border sm:pt-0 sm:pb-0',
        open ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-3 opacity-0',
      )}
      hidden={!open}
      data-state={open ? 'open' : 'closed'}
      ref={panel}
      role="dialog"
    >
      <header className="flex items-start gap-3 bg-primary px-4 py-3 text-primary-foreground">
        <div className="min-w-0 flex-1">
          <h2
            className="text-base leading-tight font-semibold text-primary-foreground"
            id={titleId}
          >
            Чат з менеджером
          </h2>
          <p className="text-xs opacity-85">
            {working
              ? `Зазвичай відповідаємо за ${config.replyTime}`
              : `Зараз не на звʼязку · працюємо ${config.from}:00–${config.to}:00`}
          </p>
        </div>
        <button
          aria-label="Закрити чат"
          className="grid size-11 place-items-center rounded-full transition-colors hover:bg-white/15"
          onClick={onClose}
          type="button"
        >
          <X aria-hidden className="size-5" />
        </button>
      </header>

      {!saved || !thread ? (
        <form className="flex min-h-0 flex-1 flex-col" noValidate onSubmit={start}>
          {/* Fields scroll; the error line and «Почати чат» stay pinned below them (a short window hid the button) */}
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4 pb-2 *:shrink-0">
            <p className="rounded-lg bg-muted px-3 py-2 text-sm text-heading">{config.greeting}</p>
            {/* Honeypot: people never see or fill it */}
            <input
              aria-hidden
              autoComplete="off"
              className="absolute left-[-9999px] h-0 w-0 opacity-0"
              name="website"
              onChange={(e) => setForm({ ...form, website: e.target.value })}
              tabIndex={-1}
              value={form.website}
            />
            <label className="grid gap-1 text-sm font-medium text-heading">
              <span>
                Як до вас звертатися{' '}
                <span aria-hidden className="text-destructive">
                  *
                </span>
              </span>
              <input
                aria-invalid={bad(form.name.trim().length >= 2)}
                autoComplete="given-name"
                className={field}
                maxLength={60}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
                value={form.name}
              />
            </label>
            <label className="grid gap-1 text-sm font-medium text-heading">
              <span className="flex items-baseline justify-between gap-2">
                <span className="whitespace-nowrap">
                  Телефон або email{' '}
                  <span aria-hidden className="text-destructive">
                    *
                  </span>
                </span>
                {/* The hint sits on the label line: no reserved empty row under the field */}
                <span className="text-xs font-normal text-destructive">
                  {(touched || contactLeft) && !contactOk(form.contact)
                    ? contactHint(form.contact)
                    : ''}
                </span>
              </span>
              <input
                aria-invalid={(touched || contactLeft) && !contactOk(form.contact)}
                autoComplete="tel"
                className={field}
                inputMode="email"
                maxLength={120}
                onBlur={() => {
                  setContactLeft(form.contact.trim().length > 0)
                  // A whole phone number reads back as «+380 98 733 86 93»
                  if (isPhoneInput(form.contact) && contactOk(form.contact))
                    setForm({ ...form, contact: formatPhone(form.contact) })
                }}
                onChange={(e) => {
                  const v = e.target.value
                  setForm({
                    ...form,
                    contact: isPhoneInput(v) ? v.replace(/[^\d+\s()-]/g, '').slice(0, 19) : v,
                  })
                }}
                placeholder="+380… або you@mail.com"
                required
                value={form.contact}
              />
            </label>
            <label className="grid gap-1 text-sm font-medium text-heading">
              <span>
                Ваше питання{' '}
                <span aria-hidden className="text-destructive">
                  *
                </span>
              </span>
              <textarea
                aria-invalid={bad(form.text.trim().length >= 2)}
                className={cn(field, 'h-24 resize-none py-2')}
                maxLength={1000}
                onChange={(e) => setForm({ ...form, text: e.target.value })}
                required
                value={form.text}
              />
            </label>
            {config.turnstileKey && (
              <>
                <Script async src="https://challenges.cloudflare.com/turnstile/v0/api.js" />
                <div
                  className="cf-turnstile"
                  data-callback="bhTurnstile"
                  data-sitekey={config.turnstileKey}
                />
              </>
            )}
            <p className="text-xs text-muted-foreground">
              Надсилаючи, ви погоджуєтесь, що ми відповімо вам тут, у месенджері чи на пошту.
            </p>
          </div>
          <div className="shrink-0 border-t px-4 pt-2 pb-4">
            <p aria-live="polite" className="min-h-5 text-sm text-destructive">
              {error}
            </p>
            <button
              className="relative h-11 w-full rounded-lg bg-primary font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-60"
              disabled={busy}
              type="submit"
            >
              <span className={busy ? 'invisible' : undefined}>Почати чат</span>
              {busy && (
                <span className="absolute inset-0 grid place-items-center">Надсилаємо…</span>
              )}
            </button>
          </div>
        </form>
      ) : (
        <>
          <div
            aria-live="polite"
            className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto bg-muted/40 p-4"
            ref={list}
          >
            <p className="self-center rounded-full bg-card px-3 py-1 text-xs text-muted-foreground">
              {config.greeting}
            </p>
            {thread.messages.map((m, i) =>
              m.from === 'system' ? (
                <p className="self-center text-center text-xs text-muted-foreground" key={i}>
                  {m.text}
                </p>
              ) : (
                <div
                  className={cn(
                    'flex max-w-[85%] flex-col gap-0.5',
                    m.from === 'buyer' ? 'self-end items-end' : 'self-start items-start',
                  )}
                  key={i}
                >
                  {m.from === 'manager' && (
                    <span className="px-1 text-[11px] text-muted-foreground">
                      {m.by || 'Менеджер'}
                    </span>
                  )}
                  <p
                    className={cn(
                      'rounded-2xl px-3 py-2 text-sm leading-snug wrap-break-word whitespace-pre-wrap',
                      m.from === 'buyer'
                        ? 'rounded-br-md bg-primary text-primary-foreground'
                        : 'rounded-bl-md border bg-card text-heading',
                    )}
                  >
                    {m.from === 'manager' ? withLinks(m.text) : m.text}
                  </p>
                  <span className="flex min-h-6 items-center gap-1 px-1 text-[10px] text-muted-foreground tabular-nums">
                    {time(m.at)}
                    {m.by === AI_NAME && m.id && (
                      <span className="ml-1 flex items-center gap-0.5">
                        {m.rating === 'down' ? (
                          <span>· Передали менеджеру, відповість тут</span>
                        ) : m.rating === 'up' ? (
                          <span>· Дякуємо!</span>
                        ) : (
                          <>
                            <span>· Корисно?</span>
                            {(['up', 'down'] as const).map((r) => (
                              <button
                                aria-label={
                                  r === 'up' ? 'Відповідь допомогла' : 'Відповідь не допомогла'
                                }
                                className="grid size-6 place-items-center rounded-full text-[13px] transition-colors hover:bg-muted"
                                key={r}
                                onClick={() => void rate(m.id!, r)}
                                type="button"
                              >
                                {r === 'up' ? '👍' : '👎'}
                              </button>
                            ))}
                          </>
                        )}
                      </span>
                    )}
                  </span>
                </div>
              ),
            )}
            {typing && (
              <div className="flex flex-col items-start gap-0.5 self-start">
                <span className="px-1 text-[11px] text-muted-foreground">{AI_NAME}</span>
                <p className="rounded-2xl rounded-bl-md border bg-card px-3 py-2 text-sm text-muted-foreground">
                  пише…
                </p>
              </div>
            )}
          </div>
          <div className="border-t bg-card p-3">
            <p aria-live="polite" className="min-h-4 pb-1 text-xs text-destructive">
              {error}
            </p>
            <div className="flex items-end gap-2">
              <textarea
                aria-label="Повідомлення"
                className="max-h-28 min-h-11 flex-1 resize-none rounded-lg border bg-background px-3 py-2.5 text-[16px] text-heading outline-none focus:border-primary"
                maxLength={1000}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    void send()
                  }
                }}
                placeholder="Напишіть повідомлення…"
                rows={1}
                value={text}
              />
              <button
                aria-label="Надіслати"
                className="grid size-11 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-50"
                disabled={busy || !text.trim()}
                onClick={() => void send()}
                type="button"
              >
                <Send aria-hidden className="size-4" />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
