// Muted looping background video over its poster image (the theme's ly-background-video): the photo shows
// first; the video loads and plays only when the visitor doesn't ask for reduced motion and Data Saver is
// off, and only once the block comes near the screen (a video far down the page must not compete with the first
// screen's picture), and fades in with its first frame; it pauses off screen. `className` adds to the video (ImageText trims the brand strip baked into
// the top of the imported videos). Client component; the poster comes from the server as children.
'use client'

import React, { useEffect, useRef, useState } from 'react'

import { cn } from '@/utilities/cn'

export function BackgroundVideo({
  src,
  className,
  children,
}: {
  src: string
  /** Unused: the photo under the video is the children (a poster attribute would load the full original). */
  poster?: string
  className?: string
  children?: React.ReactNode
}) {
  const ref = useRef<HTMLVideoElement>(null)
  const anchor = useRef<HTMLSpanElement>(null)
  const [allowed, setAllowed] = useState(false)
  const [near, setNear] = useState(false)
  const [seen, setSeen] = useState(false)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
      ?.saveData
    const update = () => setAllowed(!reduce.matches && !saveData)
    update()
    reduce.addEventListener('change', update)
    return () => reduce.removeEventListener('change', update)
  }, [])

  // Near the screen (300 px ahead): mount and play; once mounted the video stays (no reload on scrolling back)
  useEffect(() => {
    const el = anchor.current?.parentElement
    if (!el) return
    const io = new IntersectionObserver(
      ([e]) => {
        setNear(e.isIntersecting)
        if (e.isIntersecting) setSeen(true)
      },
      { rootMargin: '300px 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const play = allowed && seen
  useEffect(() => {
    const v = ref.current
    if (!v) return
    if (play && near) v.play().catch(() => setAllowed(false))
    else v.pause()
  }, [play, near])

  return (
    <>
      <span aria-hidden className="hidden" ref={anchor} />
      {children}
      {play && (
        <video
          aria-hidden
          className={cn(
            'absolute inset-0 size-full object-cover transition-opacity duration-500',
            ready ? 'opacity-100' : 'opacity-0',
            className,
          )}
          loop
          muted
          onLoadedData={() => setReady(true)}
          playsInline
          preload="auto"
          ref={ref}
          src={src}
        />
      )}
    </>
  )
}
