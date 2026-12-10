// «Написати відгук» on the product page (client): the button only; the dialog (./ReviewForm with Radix Dialog, the star
// picker, photo resizing) is its own chunk, fetched when the pointer comes near the button and opened on the click, so
// the product page's JS doesn't carry a form most buyers never open. Uses next/dynamic, ui/button.
'use client'

import dynamic from 'next/dynamic'
import React, { useEffect, useRef, useState } from 'react'

import { Button } from '@/components/ui/button'

const load = () => import('./ReviewForm').then((m) => m.ReviewForm)
const ReviewForm = dynamic(load, { ssr: false })

export function WriteReview({
  productId,
  productTitle,
}: {
  productId: number
  productTitle: string
}) {
  const [open, setOpen] = useState(false)
  // Mounted after the first click and kept, so closing plays the dialog's own exit
  const [used, setUsed] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  // Closed: focus back on the button (it is outside the dialog, so Radix has no trigger to return to)
  const wasOpen = useRef(false)
  useEffect(() => {
    if (wasOpen.current && !open) {
      const t = window.setTimeout(() => button.current?.focus({ preventScroll: true }), 0)
      wasOpen.current = false
      return () => window.clearTimeout(t)
    }
    wasOpen.current = open
  }, [open])
  return (
    <>
      <Button
        className="h-11 px-6"
        onClick={() => {
          setUsed(true)
          setOpen(true)
        }}
        onFocus={() => void load()}
        onPointerEnter={() => void load()}
        ref={button}
        type="button"
      >
        Написати відгук
      </Button>
      {used && (
        <ReviewForm
          noTrigger
          onOpenChange={setOpen}
          open={open}
          productId={productId}
          productTitle={productTitle}
        />
      )}
    </>
  )
}
