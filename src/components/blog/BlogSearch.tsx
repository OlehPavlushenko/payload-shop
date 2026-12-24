'use client'
// Blog search field in the /blog page header (the theme's page-header blog_search): a search input with a
// «Шукати» button; submitting opens /blog?q=… without a full reload (an empty field clears the search).
// While typing (2+ letters) it suggests matching articles (title or excerpt, from the list the page passes)
// in a list that hangs under the field (no layout shift); arrows/Enter/Esc work as a combobox.
// Uses next/navigation, utilities/blog.
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import React, { useId, useRef, useState } from 'react'

import { blogUrl } from '@/utilities/blog'
import { cn } from '@/utilities/cn'

export type Suggestion = {
  id: number | string
  title: string
  slug: string
  excerpt?: string | null
}

export function BlogSearch({ initial = '', posts }: { initial?: string; posts: Suggestion[] }) {
  const router = useRouter()
  const id = useId()
  const listId = `${id}-list`
  const [value, setValue] = useState(initial)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const boxRef = useRef<HTMLDivElement>(null)

  // A new search on the page (?q= changed): the field shows it (adjusted while rendering)
  const [shownInitial, setShownInitial] = useState(initial)
  if (shownInitial !== initial) {
    setShownInitial(initial)
    setValue(initial)
  }

  // Matching articles: in the title or the excerpt, any case (SQLite's LIKE ignores case only for Latin)
  const q = value.trim().toLocaleLowerCase('uk')
  const items: Suggestion[] =
    q.length < 2 || value.trim() === initial
      ? []
      : posts
          .filter((p) => `${p.title} ${p.excerpt ?? ''}`.toLocaleLowerCase('uk').includes(q))
          .slice(0, 6)

  const showList = open && items.length > 0

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    setOpen(false)
    if (active >= 0 && items[active]) {
      router.push(`/blog/${items[active].slug}`)
      return
    }
    router.push(blogUrl({ q: value.trim() || undefined }), { scroll: false })
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showList) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((i) => (i + 1) % items.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => (i <= 0 ? items.length - 1 : i - 1))
    } else if (e.key === 'Escape') {
      setOpen(false)
      setActive(-1)
    }
  }

  return (
    <div
      className="relative mt-3 w-full max-w-160"
      onBlur={(e) => {
        if (!boxRef.current?.contains(e.relatedTarget as Node)) setOpen(false)
      }}
      ref={boxRef}
    >
      <form
        aria-label="Пошук статей"
        action="/blog"
        className="flex gap-2"
        onSubmit={submit}
        role="search"
      >
        <label className="sr-only" htmlFor={`${id}-q`}>
          Пошук статей
        </label>
        <div className="relative min-w-0 flex-1">
          <svg
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" strokeLinecap="round" />
          </svg>
          <input
            aria-activedescendant={showList && active >= 0 ? `${id}-opt-${active}` : undefined}
            aria-autocomplete="list"
            aria-controls={listId}
            aria-expanded={showList}
            autoComplete="off"
            className="h-11 w-full rounded-(--btn-radius) border border-input bg-background pr-4 pl-11 text-base text-heading sm:text-sm placeholder:text-muted-foreground"
            enterKeyHint="search"
            id={`${id}-q`}
            name="q"
            onChange={(e) => {
              setValue(e.target.value)
              setActive(-1)
              setOpen(true)
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={onKeyDown}
            placeholder="Пошук статей"
            role="combobox"
            type="search"
            value={value}
          />
        </div>
        <button
          className="h-11 shrink-0 rounded-(--btn-radius) bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover"
          type="submit"
        >
          Шукати
        </button>
      </form>
      <ul
        aria-label="Підказки"
        className={cn(
          'absolute inset-x-0 top-[calc(100%+0.25rem)] z-30 grid gap-0.5 rounded-lg border bg-background p-2 shadow-lg',
          !showList && 'hidden',
        )}
        id={listId}
        role="listbox"
      >
        {items.map((item, i) => (
          <li aria-selected={i === active} id={`${id}-opt-${i}`} key={item.id} role="option">
            <Link
              className={cn(
                'block rounded-md px-3 py-2 text-sm text-heading hover:bg-muted',
                i === active && 'bg-muted',
              )}
              href={`/blog/${item.slug}`}
              onClick={() => setOpen(false)}
              tabIndex={-1}
            >
              {item.title}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
