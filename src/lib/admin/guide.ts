// The admin guide's simple Markdown (docs/ADMIN-GUIDE.md) as blocks for the «Довідка» page (components/admin/Help):
// «# » the title, «## » sections (with an id for the contents), «### » sub-headings, «- » and «1. » list items
// (indented lines continue an item), paragraphs (lines joined until an empty one); inline **bold**, `code` and
// [text](href) links (only site paths and https). HTML comments are skipped. Plain TypeScript, no imports.

export type Inline =
  { kind: 'text' | 'bold' | 'code'; text: string } | { kind: 'link'; text: string; href: string }
export type GuideBlock =
  | { kind: 'h2'; id: string; text: Inline[] }
  | { kind: 'h3'; text: Inline[] }
  | { kind: 'p'; text: Inline[] }
  | { kind: 'ul' | 'ol'; items: Inline[][] }

/** **bold**, `code` and [text](href) inside a line. */
export function inline(line: string): Inline[] {
  const out: Inline[] = []
  const re = /\*\*(.+?)\*\*|`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)/g
  let at = 0
  for (const m of line.matchAll(re)) {
    if (m.index > at) out.push({ kind: 'text', text: line.slice(at, m.index) })
    if (m[1] !== undefined) out.push({ kind: 'bold', text: m[1] })
    else if (m[2] !== undefined) out.push({ kind: 'code', text: m[2] })
    else {
      const href = m[4]
      const safe = href.startsWith('/') || href.startsWith('#') || href.startsWith('https://')
      out.push(safe ? { kind: 'link', text: m[3], href } : { kind: 'text', text: m[3] })
    }
    at = m.index + m[0].length
  }
  if (at < line.length) out.push({ kind: 'text', text: line.slice(at) })
  return out
}

const slug = (s: string, n: number) =>
  `s${n}-${s
    .toLowerCase()
    .replace(/[*`[\]()]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40)}`

export function parseGuide(source: string): { title: string; blocks: GuideBlock[] } {
  const lines = source
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\r/g, '')
    .split('\n')
  const blocks: GuideBlock[] = []
  let title = ''
  let para: string[] = []
  let list: { kind: 'ul' | 'ol'; items: string[] } | null = null
  let sections = 0

  const flush = () => {
    if (para.length) blocks.push({ kind: 'p', text: inline(para.join(' ')) })
    para = []
    if (list) blocks.push({ kind: list.kind, items: list.items.map(inline) })
    list = null
  }

  for (const raw of lines) {
    const line = raw.trimEnd()
    const item = /^(-|\d+\.)\s+(.*)$/.exec(line)
    if (!line.trim()) {
      flush()
    } else if (line.startsWith('# ')) {
      flush()
      title = line.slice(2).trim()
    } else if (line.startsWith('## ')) {
      flush()
      const text = line.slice(3).trim()
      blocks.push({ kind: 'h2', id: slug(text, ++sections), text: inline(text) })
    } else if (line.startsWith('### ')) {
      flush()
      blocks.push({ kind: 'h3', text: inline(line.slice(4).trim()) })
    } else if (item) {
      const kind = item[1] === '-' ? 'ul' : 'ol'
      if (para.length || (list && list.kind !== kind)) flush()
      list ??= { kind, items: [] }
      list.items.push(item[2])
    } else if (list && /^\s+/.test(raw)) {
      // An indented line continues the list item
      list.items[list.items.length - 1] += ` ${line.trim()}`
    } else {
      if (list) flush()
      para.push(line.trim())
    }
  }
  flush()
  return { title, blocks }
}
