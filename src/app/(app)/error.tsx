// Storefront error boundary: apology text and a retry button (Next.js error.tsx).
'use client'

import React from 'react'

export default function Error({ reset }: { reset: () => void }) {
  return (
    <div className="mx-auto my-4 flex max-w-xl flex-col rounded-lg border border-neutral-200 bg-white p-8 md:p-12 dark:border-neutral-800 dark:bg-black">
      <h2 className="text-xl font-bold">Ой!</h2>
      <p className="my-2">
        Щось пішло не так. Можливо, це тимчасова проблема, тож спробуйте ще раз.
      </p>
      <button
        className="mx-auto mt-4 flex w-full items-center justify-center rounded-full bg-blue-600 p-4 tracking-wide text-white hover:opacity-90"
        onClick={() => reset()}
        type="button"
      >
        Спробувати ще
      </button>
    </div>
  )
}
