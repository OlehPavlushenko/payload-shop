// «Нагору» button in the footer's bottom bar: smooth-scrolls to the top (instant for reduced motion).
'use client'

import { ArrowUp } from 'lucide-react'
import React from 'react'

export function BackToTop() {
  return (
    <button
      className="inline-flex h-9 items-center gap-1.5 rounded-[var(--btn-radius)] border bg-card px-3 text-sm font-semibold text-heading transition-colors hover:border-primary hover:text-primary"
      onClick={() => {
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })
      }}
      type="button"
    >
      Нагору
      <ArrowUp className="size-3.5" />
    </button>
  )
}
