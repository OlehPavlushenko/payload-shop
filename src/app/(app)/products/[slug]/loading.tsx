// Product page loading state: shown at once when a buyer opens a product that isn't cached yet, in the same grid as
// the real page (photo left / top, title, price and button right / below), so the click is answered immediately.
import React from 'react'

export default function Loading() {
  const bar = 'animate-pulse rounded bg-muted'
  return (
    <div className="container pt-3 pb-4 md:pt-6 lg:pt-8" aria-busy="true" aria-label="Завантаження товару">
      <div className="product-main grid grid-cols-[minmax(0,1fr)] gap-x-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-x-10 xl:gap-x-14">
        <div className="product-gallery mb-5 md:mb-0">
          <div className="aspect-square animate-pulse rounded-(--radius) bg-muted" />
        </div>
        <div>
          <div className={`mb-4 hidden h-4 w-2/3 md:block ${bar}`} />
          <div className={`mb-2 h-3 w-24 ${bar}`} />
          <div className={`mb-3 h-8 w-4/5 lg:h-10 ${bar}`} />
          <div className={`mb-5 h-4 w-40 ${bar}`} />
          <div className={`mb-6 h-9 w-32 ${bar}`} />
          <div className={`mb-3 h-16 w-full ${bar}`} />
          <div className={`mb-3 h-16 w-full ${bar}`} />
          <div className="mt-5 h-12 w-full animate-pulse rounded-(--btn-radius) bg-muted" />
        </div>
      </div>
    </div>
  )
}
