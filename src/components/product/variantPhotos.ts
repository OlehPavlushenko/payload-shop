// Photos of variant options: the gallery photos tied to an option (products.gallery[].variantOption, e.g. the green
// shaker) by the option's id — for image swatches on the product page, in quick view and on product cards (shown
// through next/image at a small size). Plain TypeScript, browser and server.
import type { Media, Product, VariantOption } from '@/payload-types'

export type OptionPhoto = {
  optionId: number
  /** The option's variant type */
  typeId?: number
  label: string
  swatch?: string | null
  url: string
  thumb: string
}

const media = (m: unknown): Media | null => (m && typeof m === 'object' ? (m as Media) : null)

/** The first photo of each option, in gallery order (label only when the option is populated). */
export function optionPhotos(gallery: Product['gallery'] | null | undefined): OptionPhoto[] {
  const out: OptionPhoto[] = []
  for (const g of gallery ?? []) {
    const m = media(g.image)
    const o = g.variantOption
    const id = o && typeof o === 'object' ? o.id : o
    if (!m?.url || !id || out.some((x) => x.optionId === id)) continue
    out.push({
      optionId: id,
      label: o && typeof o === 'object' ? (o as VariantOption).label : '',
      swatch:
        o && typeof o === 'object'
          ? (o as VariantOption & { swatch?: string | null }).swatch
          : null,
      ...(o && typeof o === 'object' && o.variantType
        ? { typeId: typeof o.variantType === 'object' ? o.variantType.id : o.variantType }
        : {}),
      url: m.url,
      thumb: m.thumbnailURL || m.url,
    })
  }
  return out
}

export const photoFor = (photos: OptionPhoto[], optionId: number | string) =>
  photos.find((p) => String(p.optionId) === String(optionId))
