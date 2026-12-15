// Blog helpers on a post's Lexical rich text (plain TypeScript, no dependencies): the plain text, the
// reading time (~200 words a minute, at least 1, like the theme's snippets/reading-time), the h2/h3
// headings with anchor ids for the table of contents, the date line, Ukrainian plurals and the
// blog URL with topics (?tag=…, several combine) and search (?q=…); the picture for lists (postPicture).
import type { Media } from '@/payload-types'

import { formatDateTime } from './formatDateTime'

type LexicalNode = { type?: string; tag?: string; text?: string; children?: LexicalNode[] }
type LexicalState = { root?: LexicalNode } | null | undefined

/** The text of a node and its children (paragraphs and list items separated by spaces). */
export function nodeText(node: LexicalNode | undefined): string {
  if (!node) return ''
  if (typeof node.text === 'string') return node.text
  return (node.children ?? [])
    .map(nodeText)
    .join(node.type === 'root' || node.type === 'list' ? ' ' : '')
}

export function lexicalText(content: LexicalState): string {
  return content?.root ? nodeText(content.root) : ''
}

/** Reading time in minutes: words / 200, at least 1. */
export function readingTime(content: LexicalState): number {
  const words = lexicalText(content).split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.floor(words / 200))
}

/** An anchor from heading text: any letters (Cyrillic stays readable), digits and dashes. */
export function headingSlug(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKC')
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 60)
}

export type TocHeading = { id: string; text: string; level: 2 | 3 }

/** The h2/h3 headings in document order, each with a unique id (the article renderer uses the same list). */
export function extractHeadings(content: LexicalState): TocHeading[] {
  const out: TocHeading[] = []
  const used = new Set<string>()
  const walk = (node: LexicalNode) => {
    if (node.type === 'heading' && (node.tag === 'h2' || node.tag === 'h3')) {
      const text = nodeText(node).trim()
      let id = headingSlug(text) || `section-${out.length + 1}`
      while (used.has(id)) id = `${id}-${out.length + 1}`
      used.add(id)
      out.push({ id, text, level: node.tag === 'h2' ? 2 : 3 })
      return
    }
    node.children?.forEach(walk)
  }
  if (content?.root) walk(content.root)
  return out
}

/** "28 листопада 2026 р." */
export function postDate(date: string | null | undefined): string {
  return date ? `${formatDateTime({ date, format: 'd MMMM yyyy' })} р.` : ''
}

export function pluralArticles(n: number): string {
  const m10 = n % 10
  const m100 = n % 100
  if (m10 === 1 && m100 !== 11) return `${n} стаття`
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return `${n} статті`
  return `${n} статей`
}

/** /blog with the given topics and search terms (empty ones dropped). */
export function blogUrl({ tags = [], q }: { tags?: string[]; q?: string }): string {
  const params = new URLSearchParams()
  if (q) params.set('q', q)
  for (const t of tags) params.append('tag', t)
  const qs = params.toString()
  return qs ? `/blog?${qs}` : '/blog'
}

/** The topics after a click on `tag`: added when it isn't chosen, removed when it is. */
export function toggleTag(chosen: string[], tag: string): string[] {
  return chosen.includes(tag) ? chosen.filter((t) => t !== tag) : [...chosen, tag]
}

/** The picture for a post in lists and cards: its 4:3 list cover, else its main picture. */
export function postPicture(post: { coverImage?: unknown; heroImage?: unknown }): Media | null {
  for (const m of [post.coverImage, post.heroImage])
    if (m && typeof m === 'object' && (m as Media).url) return m as Media
  return null
}

/** The wide (16:9) picture for a post: its main picture, else the list cover. */
export function postHeroPicture(post: { coverImage?: unknown; heroImage?: unknown }): Media | null {
  for (const m of [post.heroImage, post.coverImage])
    if (m && typeof m === 'object' && (m as Media).url) return m as Media
  return null
}
