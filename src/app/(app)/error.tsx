// Storefront error boundary (Next.js error.tsx): shown when a page fails to render. In the site's style, like the
// 404 page: a soft round icon, «Щось пішло не так», a calm line, «Спробувати ще» (re-renders the page: reset) and
// «На головну», links to the catalogue and contacts, and the error's short code (digest) for the shop's support —
// the message itself is not shown to buyers. Logs the error to the browser console. lucide icons.
'use client'

import { RefreshCw } from 'lucide-react'
import Link from 'next/link'
import React, { useEffect, useState } from 'react'

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const [retrying, setRetrying] = useState(false)
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <section className="container py-16 text-center md:py-24" data-section="error">
      <div className="mx-auto flex max-w-lg flex-col items-center">
        <span className="grid size-20 place-items-center rounded-full bg-secondary text-primary">
          <RefreshCw aria-hidden className="size-9" strokeWidth={1.5} />
        </span>
        <h1 className="mt-6 text-3xl md:text-[34px]">Щось пішло не так</h1>
        <p className="mt-4 max-w-md text-lg text-muted-foreground">
          Сторінка не завантажилася — найчастіше це тимчасово. Спробуйте ще раз за хвилину, ваш
          кошик на місці.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <button
            className="inline-flex h-12 min-w-44 items-center justify-center gap-2 rounded-(--btn-radius) bg-primary px-6 font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-70"
            disabled={retrying}
            onClick={() => {
              setRetrying(true)
              reset()
              window.setTimeout(() => setRetrying(false), 1500)
            }}
            type="button"
          >
            <RefreshCw aria-hidden className={retrying ? 'size-4 animate-spin' : 'size-4'} />
            Спробувати ще
          </button>
          <Link
            className="inline-flex h-12 items-center rounded-(--btn-radius) border bg-card px-6 text-heading transition-colors hover:border-primary hover:text-primary"
            href="/"
          >
            На головну
          </Link>
        </div>
        <p className="mt-6 text-sm text-muted-foreground">
          Або перейдіть до{' '}
          <Link
            className="text-heading underline underline-offset-4 hover:text-primary"
            href="/shop"
          >
            каталогу
          </Link>{' '}
          чи{' '}
          <Link
            className="text-heading underline underline-offset-4 hover:text-primary"
            href="/contact"
          >
            напишіть нам
          </Link>
          .
        </p>
        {error.digest && (
          <p className="mt-8 text-xs text-muted-foreground/70">Код помилки: {error.digest}</p>
        )}
      </div>
    </section>
  )
}
