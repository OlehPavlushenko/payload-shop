// The reviews wall's list: CSS columns (3 on desktop, 2 on tablets, 1 on phones); on phones items marked
// data-more stay hidden until «Показати ще» reveals the next `step`. Client component (useState).
'use client'

import React, { useState } from 'react'

import { Button } from '@/components/ui/button'

export function ShowMore({
  children,
  step,
  total,
}: {
  children: React.ReactNode
  step: number
  total: number
}) {
  const [shown, setShown] = useState(step)
  const items = React.Children.toArray(children).map((child, i) =>
    React.isValidElement<{ 'data-more'?: string }>(child) && i < shown
      ? React.cloneElement(child, { 'data-more': undefined })
      : child,
  )
  return (
    <>
      <ul className="columns-1 gap-4 md:columns-2 lg:columns-3">{items}</ul>
      {shown < total && (
        <Button
          className="mx-auto mt-6 flex md:hidden"
          onClick={() => setShown((n) => n + step)}
          variant="outline"
        >
          Показати ще
        </Button>
      )}
    </>
  )
}
