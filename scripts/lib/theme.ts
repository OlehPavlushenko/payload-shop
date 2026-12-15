// Helpers for importing a Shopify (Loyalty) theme: read its JSON files (they start with a /* */ banner),
// turn theme HTML/inline text into plain text with **bold**, and resolve shopify://shop_images/<file> to the
// store's CDN files URL. Used by scripts/import-loyalty-theme.ts.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

export type ThemeBlock = { type: string; disabled?: boolean; settings?: Record<string, unknown> }
export type ThemeSection = ThemeBlock & {
  blocks?: Record<string, ThemeBlock>
  block_order?: string[]
}
export type ThemeTemplate = { sections: Record<string, ThemeSection>; order: string[] }

export function readThemeJson<T>(themeDir: string, file: string): T {
  const text = readFileSync(join(themeDir, file), 'utf8').replace(/^\s*\/\*[\s\S]*?\*\//, '')
  return JSON.parse(text) as T
}

/** Enabled sections of a template/section group, in order. */
export function sectionsOf(t: ThemeTemplate): ThemeSection[] {
  return t.order.map((id) => t.sections[id]).filter((s) => s && !s.disabled)
}

/** Enabled blocks of a section, in order. */
export function blocksOf(s: ThemeSection): ThemeBlock[] {
  return (s.block_order ?? [])
    .map((id) => s.blocks?.[id])
    .filter((b): b is ThemeBlock => !!b && !b.disabled)
}

export const str = (v: unknown): string => (typeof v === 'string' ? v : '')

const entities: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  nbsp: ' ',
  '#39': "'",
}

/** Theme rich text → one line of plain text; <strong>/<b> become **bold**. */
export function htmlToText(html: unknown): string {
  return str(html)
    .replace(/<\/?(strong|b)>/g, '**')
    .replace(/<br\s*\/?>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(\w+|#\d+);/g, (m, e) => entities[e] ?? m)
    .replace(/\*\*\s*\*\*/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** The CDN folder of the store's files (theme images live there), taken from any product image URL. */
export function cdnFilesBase(imageUrls: string[]): string | null {
  for (const url of imageUrls) {
    const m = url.match(/^(https:\/\/cdn\.shopify\.com\/s\/files\/[\d/]+?)\/(?:files|products)\//)
    if (m) return `${m[1]}/files`
  }
  return null
}

/** shopify://shop_images/name.webp → https://cdn.shopify.com/s/files/…/files/name.webp */
export function shopImageUrl(ref: unknown, base: string): string | null {
  const m = str(ref).match(/^shopify:\/\/shop_images\/(.+)$/)
  return m ? `${base}/${m[1]}` : null
}
