// Shop loading state: the title band and a grid of card placeholders in the same sizes as the real page,
// so nothing jumps when products arrive.
import React from 'react'

export default function Loading() {
  return (
    <>
      <div className="bg-secondary">
        <div className="container pt-8 pb-6 md:pt-12 md:pb-8">
          <div className="h-5 w-40 animate-pulse rounded bg-card/70" />
          <div className="mt-4 h-9 w-64 animate-pulse rounded bg-card/70 md:h-12" />
          <div className="mt-6 h-9 w-full animate-pulse rounded-full bg-card/70" />
        </div>
      </div>
      <div className="container py-8 md:py-10">
        <div className="mb-6 h-10" />
        <ul className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 md:gap-x-6 xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <li key={i}>
              <div className="aspect-square animate-pulse rounded-[var(--radius)] bg-muted" />
              <div className="mt-3 h-4 w-4/5 animate-pulse rounded bg-muted" />
              <div className="mt-5 h-4 w-1/3 animate-pulse rounded bg-muted" />
            </li>
          ))}
        </ul>
      </div>
    </>
  )
}
