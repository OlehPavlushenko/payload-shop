// Shared by the «Відео» block's row (./Component.client) and viewer (./Viewer): the item shapes, how long a
// poster-only item stays in the viewer, and the reduced-motion check.
export type ShortVideoProduct = {
  id: number
  title: string
  slug: string
  price: number
  old: number | null
  image: string | null
  variants: boolean
}
export type ShortVideo = {
  id: string
  title: string
  caption: string
  video: { url: string; type: string } | null
  poster: string | null
  product: ShortVideoProduct | null
}

/** Seconds a poster-only item stays in the viewer. */
export const POSTER_SECONDS = 8

export const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
