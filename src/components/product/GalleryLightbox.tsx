// Full-screen photo viewer for the product gallery (the theme's product-lightbox): opens on the clicked
// photo, swipe or ←/→ (and the round arrow buttons) to page, Esc or ✕ to close, a «3 / 9» counter.
// Photos are contained (whole product visible) on the page background. Focus is trapped and returned by
// Radix Dialog; paging uses embla (embla-carousel-react); photos are next/image.
'use client'

import type { Media } from '@/payload-types'

import * as DialogPrimitive from '@radix-ui/react-dialog'
import useEmblaCarousel from 'embla-carousel-react'
import { ArrowLeft, ArrowRight, X } from 'lucide-react'
import Image from 'next/image'
import React, { useCallback, useEffect, useState } from 'react'

type Props = {
  images: Media[]
  title: string
  /** Index of the open photo, or null when closed. */
  index: number | null
  onClose: (lastIndex: number) => void
}

export function GalleryLightbox({ images, title, index, onClose }: Props) {
  const open = index !== null
  const [emblaRef, api] = useEmblaCarousel({ loop: images.length > 1, startIndex: index ?? 0 })
  const [current, setCurrent] = useState(index ?? 0)

  useEffect(() => {
    if (!api) return
    const onSelect = () => setCurrent(api.selectedScrollSnap())
    onSelect()
    api.on('select', onSelect)
    return () => {
      api.off('select', onSelect)
    }
  }, [api])

  useEffect(() => {
    if (api && index !== null) api.scrollTo(index, true)
  }, [api, index])

  const onKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'ArrowLeft') api?.scrollPrev()
      if (e.key === 'ArrowRight') api?.scrollNext()
    },
    [api],
  )

  const arrow =
    'absolute top-1/2 z-10 hidden size-12 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card text-heading shadow-sm outline-none transition-colors hover:border-heading focus-visible:ring-[3px] focus-visible:ring-ring/50 md:flex'

  return (
    <DialogPrimitive.Root onOpenChange={(o) => !o && onClose(current)} open={open}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-background data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          className="fixed inset-0 z-50 flex flex-col outline-none data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0"
          onKeyDown={onKeyDown}
        >
          <DialogPrimitive.Title className="sr-only">Фото: {title}</DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">
            Гортайте стрілками або свайпом, Esc — закрити.
          </DialogPrimitive.Description>

          <div className="flex h-16 shrink-0 items-center justify-between px-4 md:px-6">
            <span aria-live="polite" className="text-sm font-medium text-heading tabular-nums">
              {current + 1} / {images.length}
            </span>
            <DialogPrimitive.Close
              aria-label="Закрити"
              className="flex size-11 items-center justify-center rounded-full border border-border bg-card text-heading outline-none hover:border-heading focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <X className="size-5" />
            </DialogPrimitive.Close>
          </div>

          <div className="relative min-h-0 flex-1 pb-4 md:px-20 md:pb-8">
            <div className="h-full overflow-hidden" ref={emblaRef}>
              <div className="flex h-full">
                {images.map((image, i) => (
                  <div
                    aria-label={`Фото ${i + 1} з ${images.length}`}
                    aria-roledescription="slide"
                    className="relative h-full min-w-0 shrink-0 grow-0 basis-full"
                    key={`${image.id}-${i}`}
                    role="group"
                  >
                    <Image
                      alt={image.alt || title}
                      className="object-contain"
                      loading="eager"
                      fill
                      sizes="100vw"
                      src={image.url!}
                    />
                  </div>
                ))}
              </div>
            </div>
            {images.length > 1 && (
              <>
                <button
                  aria-label="Попереднє фото"
                  className={`${arrow} left-6`}
                  onClick={() => api?.scrollPrev()}
                  type="button"
                >
                  <ArrowLeft className="size-5" />
                </button>
                <button
                  aria-label="Наступне фото"
                  className={`${arrow} right-6`}
                  onClick={() => api?.scrollNext()}
                  type="button"
                >
                  <ArrowRight className="size-5" />
                </button>
              </>
            )}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
