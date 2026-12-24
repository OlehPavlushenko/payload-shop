// Header product search, two forms of one search panel (components/SearchPanel):
// - mode "dropdown" (desktop): the header field itself; focusing it opens a card under it with popular terms,
//   quick links, categories and «Часто купують»; typing shows live results. Esc / click outside closes it.
// - mode "sheet" (phones): a button that opens a full-screen sheet (modal <dialog>, so focus stays inside and
//   Esc closes) with its own input — a rounded field with a clear cross and «Скасувати» beside — and the same
//   contents (categories as round photos from `thumbs`); the button looks like a field, or with `trigger="icon"`
//   is a 44 px magnifier icon (the phone header's logo row). The phone menu opens it with a `search:open` event.
// Submitted queries and followed /search?q= links are remembered as recent searches (SearchPanel/recent).
// Enter goes to the results page /search?q=. While open, <html data-search-open> keeps the sticky header shown.
// Uses next/navigation, useSearchData (GET /next/search) and PanelBody — its own chunk (a dynamic import), fetched when the
// browser is idle (useIdle) or the field is touched, so the first load doesn't carry a panel shown only after a tap.
'use client'

import { SearchIcon, X } from 'lucide-react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'

import { rememberSearch, searchHref } from '@/components/SearchPanel/recent'
import type { MenuThumb } from '@/lib/menuThumbs.server'
import { useSearchData } from '@/components/SearchPanel/useSearchData'
import { cn } from '@/utilities/cn'
import { useEarlyPress } from '@/utilities/useEarlyPress'
import { useIdle } from '@/utilities/useIdle'
import { closeOnLink } from '@/utilities/closeOnLink'

type Props = {
  className?: string
  terms?: string[]
  mode?: 'dropdown' | 'sheet'
  /** Sheet mode: a field-looking button (default) or a magnifier icon. */
  trigger?: 'field' | 'icon'
  /** Category pictures by path (the phone sheet's category row). */
  thumbs?: Record<string, MenuThumb>
}

const PLACEHOLDER = 'Знайти продукт'

function useOpenFlag(open: boolean) {
  useEffect(() => {
    if (!open) return
    document.documentElement.dataset.searchOpen = ''
    return () => {
      delete document.documentElement.dataset.searchOpen
    }
  }, [open])
}

// Kept once loaded and rendered directly (no Suspense pass): the panel opens whole, never as an empty card
let PanelBody: typeof import('@/components/SearchPanel/PanelBody').PanelBody | null = null
const loadPanel = () =>
  import('@/components/SearchPanel/PanelBody').then((m) => {
    PanelBody = m.PanelBody
    return m.PanelBody
  })

// A followed «/search?q=…» link inside the panel: remember its query
const rememberClicked = (e: React.MouseEvent) => {
  const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="/search?q="]')
  const q = a ? new URL(a.href).searchParams.get('q') : null
  if (q) rememberSearch(q)
}

export const Search: React.FC<Props> = ({
  className,
  terms = [],
  mode = 'dropdown',
  trigger = 'field',
  thumbs,
}) => {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const initial = pathname === '/search' ? (searchParams.get('q') ?? '') : ''
  const [query, setQuery] = useState(initial)
  const [open, setOpen] = useState(false)
  const { start, live, loading } = useSearchData(query, open)
  const panelId = useId()
  useOpenFlag(open)
  const idle = useIdle()
  const [ready, setReady] = useState(() => !!PanelBody)
  useEffect(() => {
    if (!ready && (idle || open)) void loadPanel().then(() => setReady(true))
  }, [idle, open, ready])
  // Asked to open before the panel's code is here: it opens (a moment later) when it has arrived
  const shownOpen = open && ready

  // A new page (a link in the panel was followed): close, and show that page's query in the field. Keyed by the
  // address as text: a re-render or a filter replacing the URL with the same address must not wipe what is typed.
  // (Adjusted while rendering, not in an effect.)
  const address = `${pathname}?${searchParams.toString()}`
  const [shownOn, setShownOn] = useState(address)
  if (shownOn !== address) {
    setShownOn(address)
    setOpen(false)
    setQuery(initial)
  }

  const submit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault()
      const q = query.trim()
      if (q) rememberSearch(q)
      setOpen(false)
      ;(document.activeElement as HTMLElement | null)?.blur()
      router.push(q ? searchHref(q) : '/search')
    },
    [query, router],
  )

  // Any link in the panel closes it — also one to the page already open (e.g. «Показати всі результати» on the
  // same search), where the address doesn't change. After the click is handled, so the link still navigates.
  const closeAfterLink = closeOnLink(() => {
    setOpen(false)
    ;(document.activeElement as HTMLElement | null)?.blur()
  })
  const onPanelClick = (e: React.MouseEvent) => {
    rememberClicked(e)
    closeAfterLink(e)
  }

  const body = PanelBody && (
    <div onClickCapture={onPanelClick}>
      <PanelBody
        compact={mode === 'sheet'}
        live={live}
        loading={loading}
        query={query}
        start={start}
        terms={terms}
        thumbs={thumbs}
      />
    </div>
  )

  return mode === 'sheet' ? (
    <SheetSearch
      body={body}
      className={className}
      open={shownOpen}
      panelId={panelId}
      query={query}
      setOpen={setOpen}
      setQuery={setQuery}
      submit={submit}
      trigger={trigger}
    />
  ) : (
    <DropdownSearch
      body={body}
      className={className}
      open={shownOpen}
      panelId={panelId}
      query={query}
      setOpen={setOpen}
      setQuery={setQuery}
      submit={submit}
    />
  )
}

type PartProps = {
  body: React.ReactNode
  className?: string
  open: boolean
  panelId: string
  query: string
  setOpen: (v: boolean) => void
  setQuery: (v: string) => void
  submit: (e: React.FormEvent) => void
  trigger?: 'field' | 'icon'
}

const fieldClass =
  'h-11 w-full rounded-(--btn-radius) border border-input bg-card pr-4 pl-10 text-sm text-heading transition-colors placeholder:text-muted-foreground hover:border-muted-foreground/40 focus:border-primary focus:outline-none [&::-webkit-search-cancel-button]:appearance-none'

function DropdownSearch({
  body,
  className,
  open,
  panelId,
  query,
  setOpen,
  setQuery,
  submit,
}: PartProps) {
  const wrap = useRef<HTMLDivElement>(null)
  // The panel is centred on the field; where the field sits off-centre (tablets) it is nudged back inside the
  // screen with a 1rem margin (--panel-shift), before paint so it never shows cut off
  const [shift, setShift] = useState(0)
  useLayoutEffect(() => {
    if (!open) return
    const place = () => {
      const r = wrap.current?.getBoundingClientRect()
      if (!r) return
      const vw = document.documentElement.clientWidth
      const w = Math.min(880, vw - 32)
      const left = r.left + r.width / 2 - w / 2
      setShift(Math.round(Math.min(Math.max(left, 16), vw - 16 - w) - left))
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [open])

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open, setOpen])

  return (
    <div
      ref={wrap}
      className={cn('relative w-full', className)}
      onBlur={(e) => {
        if (!wrap.current?.contains(e.relatedTarget as Node)) setOpen(false)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          // Not the browser's own «clear the search field» (its input event would reopen the panel): just close
          e.preventDefault()
          setOpen(false)
          wrap.current?.querySelector('input')?.focus()
        }
      }}
    >
      <form role="search" aria-label="Пошук товарів" action="/search" onSubmit={submit}>
        <SearchIcon
          aria-hidden
          className="pointer-events-none absolute top-5.5 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <input
          aria-autocomplete="list"
          aria-controls={panelId}
          aria-expanded={open}
          aria-label="Пошук товарів"
          autoComplete="off"
          className={fieldClass}
          name="q"
          onChange={(e) => {
            setQuery(e.target.value)
            setOpen(true)
          }}
          onClick={() => setOpen(true)}
          onFocus={() => setOpen(true)}
          placeholder={PLACEHOLDER}
          role="combobox"
          type="search"
          value={query}
        />
      </form>
      <div
        id={panelId}
        role="region"
        aria-label="Пошук"
        aria-live="polite"
        hidden={!open}
        style={{ '--panel-shift': `${shift}px` } as React.CSSProperties}
        className="absolute top-full left-[calc(50%-min(440px,50vw-1rem)+var(--panel-shift,0px))] z-40 mt-2 max-h-[calc(100dvh-140px)] w-[min(880px,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-[calc(var(--radius)*1.4)] border bg-card p-6 shadow-[0_24px_60px_-12px_rgb(20_40_20/0.25)] animate-in fade-in slide-in-from-top-2 duration-150 motion-reduce:animate-none"
      >
        {open && body}
      </div>
    </div>
  )
}

function SheetSearch({
  body,
  className,
  open,
  panelId,
  query,
  setOpen,
  setQuery,
  submit,
  trigger = 'field',
}: PartProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)

  // The header's phone icon, pressed before this code came
  useEarlyPress(trigger === 'icon' ? 'search' : '', () => setOpen(true))
  // The phone menu's search field
  useEffect(() => {
    const onOpen = () => setOpen(true)
    window.addEventListener('search:open', onOpen)
    return () => window.removeEventListener('search:open', onOpen)
  }, [setOpen])

  useEffect(() => {
    const d = dialog.current
    if (!d) return
    if (open && !d.open) {
      d.showModal()
      document.documentElement.style.overflow = 'hidden'
      input.current?.focus()
    } else if (!open && d.open) d.close()
    if (!open) document.documentElement.style.overflow = ''
  }, [open])

  return (
    <div className={className}>
      {trigger === 'icon' ? (
        <button
          aria-haspopup="dialog"
          aria-label="Пошук"
          className="grid size-11 place-items-center rounded-lg text-heading transition-colors hover:bg-muted"
          data-early="search"
          onClick={() => setOpen(true)}
          type="button"
        >
          <SearchIcon aria-hidden className="size-5" strokeWidth={1.75} />
        </button>
      ) : (
        <button
          aria-haspopup="dialog"
          className={cn(fieldClass, 'relative flex items-center text-left text-muted-foreground')}
          onClick={() => setOpen(true)}
          type="button"
        >
          <SearchIcon aria-hidden className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2" />
          <span className={cn('truncate', query && 'text-heading')}>{query || PLACEHOLDER}</span>
        </button>
      )}

      <dialog
        ref={dialog}
        aria-label="Пошук"
        className="m-0 h-dvh max-h-dvh w-full max-w-none overflow-y-auto overscroll-contain bg-background p-0 text-foreground backdrop:bg-black/40 open:animate-in open:fade-in open:slide-in-from-top-4 open:duration-200 motion-reduce:open:animate-none"
        onCancel={() => setOpen(false)}
        onClick={(e) => {
          if (e.target === e.currentTarget) setOpen(false)
        }}
      >
        <div className="px-4 pt-3 pb-8">
          <form
            role="search"
            aria-label="Пошук товарів"
            action="/search"
            className="sticky top-0 z-10 -mx-4 flex items-center gap-3 bg-background px-4 pt-0 pb-3"
            onSubmit={submit}
          >
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">Пошук товарів</span>
              <SearchIcon
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-4 size-4.5 -translate-y-1/2 text-heading"
                strokeWidth={1.75}
              />
              <input
                ref={input}
                aria-controls={panelId}
                autoComplete="off"
                className="h-12 w-full rounded-full border border-transparent bg-muted pr-11 pl-11 text-[16px] text-heading transition-colors placeholder:text-muted-foreground focus:border-primary/50 focus:bg-card focus:outline-none focus-visible:ring-0! focus-visible:ring-offset-0! [&::-webkit-search-cancel-button]:appearance-none"
                enterKeyHint="search"
                name="q"
                onChange={(e) => setQuery(e.target.value)}
                placeholder={PLACEHOLDER}
                type="search"
                value={query}
              />
              {query && (
                <button
                  aria-label="Очистити"
                  className="absolute top-1/2 right-2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:text-heading"
                  onClick={() => {
                    setQuery('')
                    input.current?.focus()
                  }}
                  type="button"
                >
                  <span className="grid size-5 place-items-center rounded-full bg-muted-foreground/25">
                    <X aria-hidden className="size-3" strokeWidth={2.5} />
                  </span>
                </button>
              )}
            </label>
            <button
              className="h-11 shrink-0 text-[15px] font-medium text-heading"
              onClick={() => setOpen(false)}
              type="button"
            >
              Скасувати
            </button>
          </form>
          <div id={panelId} aria-live="polite" className="pt-4">
            {open && body}
          </div>
        </div>
      </dialog>
    </div>
  )
}
