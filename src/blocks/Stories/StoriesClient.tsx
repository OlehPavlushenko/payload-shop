// Shoppable stories (client): a row of circles, Instagram-like — a green→amber gradient ring with a white gap for
// new ones, a thin grey ring once seen (remembered in localStorage), the cover filling the circle, the label in up
// to two lines, a slowly turning ring on new ones and a caption «Історії — натисніть кружечок…» under the row; on
// desktop the row rides on the hero's bottom edge; centred when it fits, scrolls with snap on phones. On a tap a full-screen viewer in a native <dialog> (focus stays inside, Esc closes): progress bars across the top,
// the photo with a slow zoom (a square / wide photo is shown whole over its blurred copy, not cropped) or the video (muted autoplay, a sound button), the caption, and a product chip with
// the price and «У кошик» (the ecommerce plugin's cart; products with variants open their page instead).
// Tap the left / right third to go back / forward, hold to pause, swipe down to close; arrows, space and Esc
// on the keyboard (the viewer and its product chips are in ./Viewer). No layout jumps: the circles row has a fixed height. Uses
// utilities/useBrowser (the seen list), utilities/sizedImage (circle covers at 256 px through Next's optimizer, not the original).
'use client'

import { Play } from 'lucide-react'
import React, { useCallback, useMemo, useRef, useState } from 'react'

import { cn } from '@/utilities/cn'
import { sizedImage, sizedSrcSet } from '@/utilities/sizedImage'
import { readStored, useStored, writeStored } from '@/utilities/useBrowser'

import { Viewer } from './Viewer'

export type StoryProduct = {
  id: number
  title: string
  slug: string
  price: number
  old: number | null
  image: string | null
  variants: boolean
}
export type Story = {
  id: string
  title: string
  media: string
  video: boolean
  tall: boolean
  cover: string | null
  caption: string
  seconds: number
  products: StoryProduct[]
}

const SEEN_KEY = 'bh-stories-seen'
const parseSeen = (raw: string | null): string[] => {
  try {
    const list: unknown = JSON.parse(raw || '[]')
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

export function StoriesClient({ stories }: { stories: Story[] }) {
  // The seen stories of this browser (none on the server: every ring starts "new", then the browser's list)
  const seenRaw = useStored(SEEN_KEY)
  const seen = useMemo(() => parseSeen(seenRaw), [seenRaw])
  const [open, setOpen] = useState<number | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)

  const markSeen = useCallback((id: string) => {
    const now = parseSeen(readStored(SEEN_KEY))
    if (now.includes(id)) return
    writeStored(SEEN_KEY, JSON.stringify([...now, id].slice(-100)))
  }, [])

  const show = (i: number) => {
    setOpen(i)
    dialog.current?.showModal()
  }
  const close = useCallback(() => {
    dialog.current?.close()
    setOpen(null)
  }, [])

  return (
    <>
      {/* On desktop the row rides on the hero's bottom edge (pulled up over the photo; z-20: above the hero, under the sticky header's z-30). The scroller has room above
          and below, so the rings' halo and shadow are not clipped; centred when it fits, scrolls with snap when not. On desktop
          it keeps clear of the hero's corners, where the slider's dots (left) and arrows (right) sit. Its full-width box
          still lies over them, so on desktop the box lets clicks through and only the circles take them. */}
      <div className="relative z-20 lg:pointer-events-none lg:-mt-22">
        <div className="-mx-4 overflow-x-auto px-4 scrollbar-none sm:mx-0 sm:px-0 lg:mx-auto lg:max-w-[calc(100%-19rem)] [&::-webkit-scrollbar]:hidden">
          <ul
            aria-label="Сторіс"
            data-floating-avoid=""
            className="mx-auto flex w-max snap-x snap-mandatory gap-3 px-1 pt-2 pb-1 sm:gap-6 lg:gap-3 lg:pt-3 xl:gap-6"
          >
            {stories.map((s, i) => {
              const done = seen.includes(s.id)
              return (
                <li className="shrink-0 snap-start scroll-ml-4 lg:pointer-events-auto" key={s.id}>
                  <button
                    aria-label={`Історія: ${s.title}${done ? ' (переглянуто)' : ''}`}
                    className="group flex w-20 flex-col items-center gap-2 rounded-2xl outline-none focus-visible:ring-0! focus-visible:ring-offset-0! sm:w-24 lg:w-29"
                    onClick={() => show(i)}
                    type="button"
                  >
                    <span
                      className={cn(
                        'relative grid size-19 place-items-center rounded-full transition-[transform,box-shadow] duration-300 ease-out group-hover:-translate-y-0.5 group-focus-visible:ring-[3px] group-focus-visible:ring-ring/50 group-active:scale-95 sm:size-22 lg:size-28 lg:shadow-[0_0_0_6px_var(--background),0_14px_30px_-12px_rgb(31_51_32/0.5)]',
                        done ? 'bg-border p-px' : 'p-0.75',
                      )}
                    >
                      {/* A new story: the gradient ring slowly turns (as in Instagram), so it reads as «stories», not as slider dots */}
                      {!done && (
                        <span
                          aria-hidden
                          className="absolute inset-0 animate-spin rounded-full bg-[conic-gradient(from_210deg,var(--brand-ink),var(--brand),color-mix(in_oklab,var(--brand)_50%,white),var(--promo-gold),var(--promo-from),var(--brand),var(--brand-ink))] animation-duration-[7s] motion-reduce:animate-none"
                        />
                      )}
                      <span className="relative block size-full overflow-hidden rounded-full border-[3px] border-background bg-muted">
                        {s.cover && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            alt=""
                            className="size-full scale-[1.18] object-cover transition-transform duration-500 ease-out group-hover:scale-[1.26]"
                            decoding="async"
                            loading="lazy"
                            sizes="(min-width: 768px) 118px, 76px"
                            src={sizedImage(s.cover, 256)}
                            srcSet={sizedSrcSet(s.cover, [128, 256])}
                          />
                        )}
                      </span>
                      {s.video && (
                        <span
                          aria-hidden
                          className="absolute right-0.5 bottom-0.5 grid size-6 place-items-center rounded-full border-2 border-background bg-heading text-white sm:right-1 sm:bottom-1 lg:size-7"
                        >
                          <Play className="size-2.5 fill-current lg:size-3" />
                        </span>
                      )}
                    </span>
                    <span
                      className={cn(
                        'line-clamp-2 w-full text-center text-xs leading-tight sm:text-[13px]',
                        done ? 'text-muted-foreground' : 'font-semibold text-heading',
                      )}
                    >
                      {s.title}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
        {/* Says what the circles are */}
        <p className="mt-2 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
          <Play aria-hidden className="size-3 fill-current" />
          Історії — натисніть кружечок, щоб подивитися
        </p>
      </div>
      <dialog
        aria-label="Сторіс"
        className="m-0 h-dvh max-h-none w-screen max-w-none bg-transparent p-0 backdrop:bg-black/85"
        onCancel={(e) => {
          e.preventDefault()
          close()
        }}
        ref={dialog}
      >
        {open !== null && (
          <Viewer
            index={open}
            onClose={close}
            onIndex={(i) => (i < 0 || i >= stories.length ? close() : setOpen(i))}
            onSeen={markSeen}
            stories={stories}
          />
        )}
      </dialog>
    </>
  )
}
