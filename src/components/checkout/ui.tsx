// Small building blocks of the checkout page (./CheckoutPage and its steps): Step (a white numbered card), Field
// (a label with the error beside it, so nothing moves), CheckRow (a checkbox line) and EmptyCart (the page when the
// cart is empty), and useStickyFit for the summary column. Uses lucide-react, next/link and ui/button.
import { ShoppingBag } from 'lucide-react'
import Link from 'next/link'
import React, { useCallback } from 'react'

import { Button } from '@/components/ui/button'

export function Step({
  n,
  title,
  children,
}: {
  n: number
  title: string
  children: React.ReactNode
}) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-4 rounded-(--radius) bg-card p-5 shadow-[0_1px_2px_rgb(31_51_32/0.04),0_8px_24px_rgb(31_51_32/0.06)] md:p-8">
      <legend className="float-left mb-1 flex w-full items-center gap-3 border-b border-border pb-4 font-heading text-lg font-semibold text-heading">
        <span className="flex size-7 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground">
          {n}
        </span>
        {title}
      </legend>
      {children}
    </fieldset>
  )
}

export function Field({
  id,
  label,
  error,
  hint,
  children,
}: {
  id: string
  label: string
  error?: string
  hint?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <label className="text-sm whitespace-nowrap text-foreground" htmlFor={id}>
          {label}
        </label>
        <span aria-live="polite" className="truncate text-xs text-destructive" id={`${id}-error`}>
          {error}
        </span>
      </div>
      {children}
      {hint ? (
        <p className="flex min-h-8 items-center gap-x-1.5 text-xs leading-snug text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

export function CheckRow({
  checked,
  onChange,
  children,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  children: React.ReactNode
}) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5 text-sm text-muted-foreground">
      <input
        checked={checked}
        className="mt-0.5 size-4 shrink-0 accent-primary"
        onChange={(e) => onChange(e.target.checked)}
        type="checkbox"
      />
      <span>{children}</span>
    </label>
  )
}

export function EmptyCart() {
  return (
    <section className="bg-muted py-16">
      <div className="container">
        <div className="mx-auto flex max-w-xl flex-col items-center gap-4 rounded-(--radius) bg-card px-6 py-14 text-center">
          <ShoppingBag className="size-12 text-muted-foreground" strokeWidth={1.25} />
          <h1 className="font-heading text-2xl font-bold text-heading">У кошику поки порожньо</h1>
          <p className="text-sm text-muted-foreground">
            Додайте товари, і тут можна буде оформити замовлення.
          </p>
          <Button asChild className="px-8" size="lg">
            <Link href="/shop">До каталогу</Link>
          </Button>
        </div>
      </div>
    </section>
  )
}

/** A sticky column that may be taller than the screen: its top sits under the header (--sticky-top) when it fits,
 * else it goes up so the column's bottom stays 16 px above the screen's bottom. */
// A callback ref with a cleanup (React 19): the column mounts only after the cart loads, so the fitting starts
// when the element itself arrives and stops when it goes.
export function useStickyFit() {
  return useCallback((el: HTMLElement | null) => {
    if (!el) return
    const fit = () => {
      const header =
        parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sticky-top')) ||
        24
      el.style.top = `${Math.min(header, window.innerHeight - el.offsetHeight - 16)}px`
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    window.addEventListener('resize', fit)
    // The header showing / hiding changes --sticky-top
    const mo = new MutationObserver(fit)
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] })
    return () => {
      ro.disconnect()
      mo.disconnect()
      window.removeEventListener('resize', fit)
    }
  }, [])
}
