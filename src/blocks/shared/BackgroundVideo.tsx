// Muted looping background video over its poster image (the theme's ly-background-video): the photo shows
// first; the video loads and plays only when the visitor doesn't ask for reduced motion and Data Saver is
// off, and fades in with its first frame. `className` adds to the video (ImageText trims the brand strip baked into
// the top of the imported videos). Client component; the poster comes from the server as children.
'use client'

import React, { useEffect, useRef, useState } from 'react'

import { cn } from '@/utilities/cn'

export function BackgroundVideo({
  src,
  poster,
  className,
  children,
}: {
  src: string
  poster?: string
  className?: string
  children?: React.ReactNode
}) {
  const ref = useRef<HTMLVideoElement>(null)
  const [play, setPlay] = useState(false)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
    const update = () => setPlay(!reduce.matches && !saveData)
    update()
    reduce.addEventListener('change', update)
    return () => reduce.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    const v = ref.current
    if (!v) return
    if (play) v.play().catch(() => setPlay(false))
    else v.pause()
  }, [play])

  return (
    <>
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
          poster={poster}
          preload="auto"
          ref={ref}
          src={src}
        />
      )}
    </>
  )
}
