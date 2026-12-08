// 404 page like the theme's main-404 + templates/404.json: a big green «404», «Такої сторінки немає», a line of
// text, a search field (GET /search) with «Шукати», «Повернутися до покупок» and «На головну», then the
// «Популярне зараз» slider of best sellers (components/Search/PopularNow).
import { ArrowRight, SearchIcon } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

import { PopularNow } from '@/components/Search/PopularNow'

export default function NotFound() {
  return (
    <>
      <section className="container py-16 text-center md:py-24" data-section="not-found">
        <div className="mx-auto max-w-xl">
          <p
            aria-hidden
            className="font-heading text-[120px] leading-none font-bold tracking-[-0.04em] text-primary md:text-[168px]"
          >
            404
          </p>
          <h1 className="mt-4 text-3xl md:text-[34px]">Такої сторінки немає</h1>
          <p className="mx-auto mt-4 max-w-md text-lg text-muted-foreground">
            Можливо, посилання застаріло. Скористайтеся пошуком або перегляньте каталог.
          </p>
          <form action="/search" className="mx-auto mt-6 flex max-w-[460px] gap-2" role="search">
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">Пошук товарів</span>
              <SearchIcon
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <input
                autoComplete="off"
                className="h-11 w-full rounded-[var(--radius)] border border-input bg-card pr-4 pl-10 text-base text-heading placeholder:text-muted-foreground focus:border-primary focus:outline-none sm:text-[15px]"
                name="q"
                placeholder="Знайти продукт"
                type="search"
              />
            </label>
            <button
              className="h-11 shrink-0 rounded-[var(--btn-radius)] bg-primary px-6 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
              type="submit"
            >
              Шукати
            </button>
          </form>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
            <Link
              className="inline-flex h-11 items-center gap-2 rounded-[var(--btn-radius)] border bg-card px-5 text-sm text-heading transition-colors hover:border-primary hover:text-primary"
              href="/shop"
            >
              Повернутися до покупок
              <ArrowRight aria-hidden className="size-4" />
            </Link>
            <Link
              className="text-sm text-heading underline underline-offset-4 hover:text-primary"
              href="/"
            >
              На головну
            </Link>
          </div>
        </div>
      </section>
      <PopularNow />
    </>
  )
}
