// «Зауваження» shared by the storefront layer (components/Remarks), the admin page (components/admin/Remarks) and
// the collection (collections/Remarks): the statuses with their labels and tones, the shape the browser sends, a short
// device line from the user agent and the place a pin goes back to. No server imports (used in the browser).

export type RemarkStatus = 'new' | 'progress' | 'fixed' | 'wontfix'

export const REMARK_STATUSES: {
  value: RemarkStatus
  label: string
  tone: 'red' | 'amber' | 'green' | 'grey'
}[] = [
  { value: 'new', label: 'Нове', tone: 'red' },
  { value: 'progress', label: 'В роботі', tone: 'amber' },
  { value: 'fixed', label: 'Виправлено', tone: 'green' },
  { value: 'wontfix', label: 'Не баг / не робимо', tone: 'grey' },
]

export const statusLabel = (s?: string | null) =>
  REMARK_STATUSES.find((x) => x.value === s)?.label ?? 'Нове'

/** Still to do (pins shown on the page by default). */
export const OPEN_STATUSES: RemarkStatus[] = ['new', 'progress']

/**
 * Where on the page: the element under the click (a CSS path, its text) and the click inside it as fractions of its
 * box (so the pin finds its place on another screen width), plus the page point as a fallback (x in % of the page
 * width, y in px from the top).
 */
/** Where a remark points: an element (CSS path) and the click inside it (fx / fy, fractions), the page point x (% of the
 *  page width) / y (px) as a fallback; an outlined area adds its size — fw / fh (fractions of the element) and w / h (px). */
export type RemarkPin = {
  selector?: string
  elementText?: string
  fx?: number
  fy?: number
  fw?: number
  fh?: number
  x?: number
  y?: number
  w?: number
  h?: number
  /** Left inside a window (cart drawer, popup): its name, «Кошик» — the pin shows only while it is open */
  win?: string
}

/** The window a pin was left in (older pins only have it in their label: «… у вікні «Кошик»») */
export const pinWindow = (pin?: RemarkPin | null): string | null =>
  pin?.win || pin?.elementText?.match(/у вікні «([^»]+)»/)?.[1] || null

export type RemarkReply = {
  id?: string | null
  authorName?: string | null
  text: string
  at?: string | null
}

/** A remark as the storefront and the admin page read it (REST, depth 0). */
export type RemarkDoc = {
  id: number
  text: string
  status: RemarkStatus
  path: string
  url?: string | null
  pin?: RemarkPin | null
  viewportWidth?: number | null
  viewportHeight?: number | null
  device?: string | null
  authorName?: string | null
  replies?: RemarkReply[] | null
  /** A screenshot was saved (the picture: GET /api/remarks/:id/shot, team only). */
  hasShot?: boolean | null
  createdAt: string
}

/** «Телефон · iOS · Safari · 390×844» from the browser's user agent and the window size. */
export function deviceLine(ua: string, width: number, height: number): string {
  const kind = width < 640 ? 'Телефон' : width < 1024 ? 'Планшет' : 'Компʼютер'
  const os = /iPhone|iPad|iPod/.test(ua)
    ? 'iOS'
    : /Android/.test(ua)
      ? 'Android'
      : /Windows/.test(ua)
        ? 'Windows'
        : /Mac OS X/.test(ua)
          ? 'macOS'
          : /Linux/.test(ua)
            ? 'Linux'
            : ''
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /OPR\//.test(ua)
      ? 'Opera'
      : /SamsungBrowser/.test(ua)
        ? 'Samsung'
        : /Firefox\//.test(ua)
          ? 'Firefox'
          : /Chrome\//.test(ua)
            ? 'Chrome'
            : /Safari\//.test(ua)
              ? 'Safari'
              : ''
  return [kind, os, browser, `${width}×${height}`].filter(Boolean).join(' · ')
}

/** The address that opens the page with this remark shown (the storefront layer reads ?remark=<id>). */
export function remarkLink(r: Pick<RemarkDoc, 'id' | 'path'>): string {
  const [base, hash] = r.path.split('#')
  return `${base}${base.includes('?') ? '&' : '?'}remark=${r.id}${hash ? `#${hash}` : ''}`
}
