// Search results filters (sidebar on desktop, a collapsible «Фільтри» panel on phones): Ціна, Наявність and
// checkbox groups (Бренд, Форма випуску, Для чого, Особливості, Категорія) with product counts. The URL format
// is the shared one of src/lib/productFilters (?min=&max=&stock=1&brand=…&form=…&purpose=…&features=…) plus
// ?category=. Every change updates the URL, keeping the query and sort and going back to page 1; price inputs
// wait 600 ms after typing. Uses next/navigation.
'use client'

import { ChevronDown, SlidersHorizontal } from 'lucide-react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import React, { useRef, useState } from 'react'

import { cn } from '@/utilities/cn'

export type FilterGroup = {
  /** URL parameter name (brand, form, purpose, features, category). */
  name: string
  title: string
  options: { value: string; label: string; count: number }[]
}

type Props = {
  groups: FilterGroup[]
  inStockCount: number
  maxPrice: number
}

const FILTER_KEYS = ['min', 'max', 'stock', 'brand', 'form', 'purpose', 'features', 'category']

function Box({
  title,
  children,
  open = true,
}: {
  title: string
  children: React.ReactNode
  open?: boolean
}) {
  return (
    <details open={open} className="group rounded-[var(--radius)] border bg-card">
      <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3.5 text-sm font-semibold text-heading [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown aria-hidden className="size-4 transition-transform group-open:rotate-180" />
      </summary>
      <div className="px-4 pb-4">{children}</div>
    </details>
  )
}

const checkClass = 'size-4 shrink-0 rounded border-input accent-[var(--primary)]'

function Check({
  name,
  value,
  label,
  count,
  checked,
  onChange,
}: {
  name: string
  value: string
  label: string
  count: number
  checked: boolean
  onChange: () => void
}) {
  return (
    <label
      className={cn(
        'flex items-center gap-3 py-1 text-sm text-heading',
        !count && !checked && 'opacity-50',
      )}
    >
      <input
        className={checkClass}
        defaultChecked={checked}
        name={name}
        onChange={onChange}
        type="checkbox"
        value={value}
      />
      <span className="flex-1">{label}</span>
      <span className="text-xs text-muted-foreground">{count}</span>
    </label>
  )
}

export function Filters({ groups, inStockCount, maxPrice }: Props) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const form = useRef<HTMLFormElement>(null)
  const [show, setShow] = useState(false)
  // Bumped by «Скинути фільтри»: the form remounts with empty fields.
  const [resetKey, setResetKey] = useState(0)
  const timer = useRef<number>(0)

  function push(next: URLSearchParams) {
    router.push(`${pathname}?${next.toString()}`, { scroll: false })
  }
  function apply() {
    if (!form.current) return
    const next = new URLSearchParams()
    for (const key of ['q', 'sort']) {
      const v = params.get(key)
      if (v) next.set(key, v)
    }
    for (const [k, v] of new FormData(form.current).entries()) {
      if (typeof v === 'string' && v.trim()) next.append(k, v.trim())
    }
    push(next)
  }
  const later = () => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(apply, 600)
  }
  const active = FILTER_KEYS.some((k) => params.has(k))

  const fields = (
    <form
      key={resetKey}
      ref={form}
      className="grid gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        apply()
      }}
    >
      <Box title="Ціна">
        <p className="mb-3 text-xs text-muted-foreground">
          Найвища ціна — {maxPrice.toLocaleString('uk-UA')} ₴
        </p>
        <div className="flex items-center gap-2">
          {(['min', 'max'] as const).map((name, i) => (
            <React.Fragment key={name}>
              {i === 1 && <span aria-hidden>–</span>}
              <label className="relative flex-1">
                <span className="sr-only">{name === 'min' ? 'Ціна від, ₴' : 'Ціна до, ₴'}</span>
                <span
                  aria-hidden
                  className="absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground"
                >
                  ₴
                </span>
                <input
                  className="h-10 w-full rounded-[var(--radius)] border border-input bg-background pr-2 pl-7 text-sm text-heading focus:border-primary focus:outline-none"
                  defaultValue={params.get(name) ?? ''}
                  inputMode="numeric"
                  min={0}
                  name={name}
                  onChange={later}
                  placeholder={name === 'min' ? '0' : String(maxPrice)}
                  type="number"
                />
              </label>
            </React.Fragment>
          ))}
        </div>
      </Box>

      <Box title="Наявність">
        <Check
          checked={params.get('stock') === '1'}
          count={inStockCount}
          label="Є в наявності"
          name="stock"
          onChange={apply}
          value="1"
        />
      </Box>

      {groups.map((g) => {
        const chosen = new Set(params.getAll(g.name))
        return (
          <Box key={g.name} open={g.name !== 'category' || chosen.size > 0} title={g.title}>
            <ul className="grid gap-0.5">
              {g.options.map((o) => (
                <li key={o.value}>
                  <Check
                    checked={chosen.has(o.value)}
                    count={o.count}
                    label={o.label}
                    name={g.name}
                    onChange={apply}
                    value={o.value}
                  />
                </li>
              ))}
            </ul>
          </Box>
        )
      })}

      {active && (
        <button
          className="justify-self-start text-sm text-primary underline underline-offset-4 hover:text-primary-hover"
          onClick={() => {
            const next = new URLSearchParams()
            const q = params.get('q')
            if (q) next.set('q', q)
            push(next)
            setResetKey((k) => k + 1)
          }}
          type="button"
        >
          Скинути фільтри
        </button>
      )}
    </form>
  )

  return (
    <div>
      <p className="mb-4 hidden items-center gap-2 text-sm font-bold tracking-[0.06em] text-heading uppercase lg:flex">
        <SlidersHorizontal aria-hidden className="size-4" />
        Фільтри
      </p>
      <button
        aria-expanded={show}
        className={cn(
          'inline-flex h-10 items-center gap-2 rounded-[var(--radius)] border bg-card px-4 text-sm font-semibold text-heading lg:hidden',
          active && 'border-primary text-primary',
        )}
        onClick={() => setShow(!show)}
        type="button"
      >
        <SlidersHorizontal aria-hidden className="size-4" />
        Фільтри
      </button>
      <div className={cn(show ? 'mt-3 block' : 'hidden', 'lg:mt-0 lg:block')}>{fields}</div>
    </div>
  )
}
