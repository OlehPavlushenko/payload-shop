// The admin's quick search (Ctrl+K, components/admin/CommandPalette) as plain rules, shared by the browser, the
// server (./search.server) and tests/int/adminSearch: what a typed query means — an order number («1042», «№1042»,
// «#1042»), a phone in any form (0671234567, +380 67 123 45 67, 67 123…) as the digits kept in the orders, a ТТН,
// the words of a name in the case forms SQLite's LIKE needs (it ignores case for Latin letters only) — and the links
// a role may open: the menu's sections (lib/admin/menu, by `job` and switched-off features), the settings cards,
// «Довідка», and the «create» actions. Plain TypeScript (lib/phone, lib/admin/menu).
import type { Job } from '@/access/roles'
import { C, MENU, SETTINGS_CARDS } from '@/lib/admin/menu'
import { digits, phone380 } from '@/lib/phone'

export type SearchQuery = {
  /** The text as typed, trimmed and cut to 80 characters. */
  text: string
  /** An order number when the query is one («1042», «№ 1042», «#1042»). */
  number: number | null
  /** Digits to look for inside a phone kept as «+380 67 123 45 67» (spaces and «+» removed), or null. */
  phone: string | null
  /** Digits to look for inside a ТТН, or null. */
  waybill: string | null
  /** The text in the case forms to try with LIKE: as typed, lower, Capitalised, Each Word, UPPER. */
  forms: string[]
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** What a typed query may be. */
export function parseQuery(raw: string): SearchQuery {
  const text = String(raw ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 80)
  const d = digits(text)
  // Only digits, spaces, «+», «-», «(», «)», «№», «#»: a number, a phone or a ТТН rather than a name
  const numeric = !!d && /^[\d\s+\-()№#]+$/.test(text)
  const num = /^(?:№|#)?\s*(\d{1,7})$/.exec(text)
  const full = numeric ? phone380(text) : null
  // A part of a phone: «067 123» → «67123» (the stored phone starts «+380 67…», so the leading 0 goes)
  const part = d.startsWith('380') ? d : d.replace(/^0/, '')
  const low = text.toLowerCase()
  const forms = text
    ? [...new Set([text, low, cap(low), low.split(' ').map(cap).join(' '), text.toUpperCase()])]
    : []
  return {
    text,
    number: num ? Number(num[1]) : null,
    phone: full ?? (numeric && part.length >= 4 ? part : null),
    waybill: numeric && d.length >= 6 ? d : null,
    forms,
  }
}

export type SearchLink = {
  href: string
  label: string
  /** Where it sits («Замовлення», «Налаштування»), shown after the label and matched too. */
  hint?: string
  /** A top-level place: shown before anything is typed. */
  top?: boolean
}

/** «Create» actions: the job each one needs. */
export const ACTIONS: (SearchLink & { job: Job })[] = [
  { href: '/admin/orders/new', label: 'Нове замовлення', job: 'orders' },
  { href: `${C}/products/create`, label: 'Додати товар', job: 'content' },
  { href: `${C}/discounts/create`, label: 'Новий промокод', job: 'content' },
  { href: `${C}/pages/create`, label: 'Нова сторінка', job: 'content' },
  { href: `${C}/posts/create`, label: 'Новий запис у блозі', job: 'content' },
]

/** The places and actions a user with these jobs may open (`off` = switched-off features). */
export function searchLinks(jobs: Job[], off: string[]) {
  const ok = (job?: Job) => !job || jobs.includes(job)
  const sections: SearchLink[] = []
  const seen = new Set<string>()
  const add = (l: SearchLink) => {
    if (seen.has(`${l.href} ${l.label}`)) return
    seen.add(`${l.href} ${l.label}`)
    sections.push(l)
  }
  for (const s of MENU) {
    if (!ok(s.job)) continue
    const subs = (s.subs ?? []).filter((x) => ok(x.job) && !(x.feature && off.includes(x.feature)))
    if (s.subs && !subs.length) continue
    add({
      href: subs.some((x) => x.href === s.href) || !s.subs ? s.href : subs[0].href,
      label: s.label,
      top: true,
    })
    for (const x of subs)
      if (x.label !== s.label) add({ href: x.href, label: x.label, hint: s.label })
  }
  add({ href: '/admin/settings', label: 'Налаштування', top: true })
  for (const c of SETTINGS_CARDS)
    if (ok(c.job)) add({ href: c.href, label: c.title, hint: 'Налаштування' })
  add({ href: '/admin/help', label: 'Довідка', top: true })
  const actions: SearchLink[] = ACTIONS.filter((a) => ok(a.job)).map((a) => ({
    href: a.href,
    label: a.label,
    top: true,
  }))
  return { sections, actions }
}

// Both sides compared in lower case with one apostrophe («ім'я» finds «Ім’я»)
const fold = (s: string) => s.toLowerCase().replace(/[’ʼ'`]/g, '’')

/** The links whose label or place contains every typed word; all of `top` ones when nothing is typed. */
export function matchLinks(list: SearchLink[], q: string, limit = 6): SearchLink[] {
  const words = fold(q).split(/\s+/).filter(Boolean)
  if (!words.length) return list.filter((l) => l.top)
  return list
    .filter((l) => {
      const hay = fold(`${l.label} ${l.hint ?? ''}`)
      return words.every((w) => hay.includes(w))
    })
    .slice(0, limit)
}
