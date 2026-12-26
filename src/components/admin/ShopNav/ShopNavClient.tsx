// The admin menu's links (client part of ./index; the list itself is lib/admin/menu): each section with an icon and a badge; the open section (the
// current page is one of its places) shows its sub-links under it, the current one highlighted. «Довідка» and Settings sit at
// the bottom. The breadcrumbs above every page get the section in front («Налаштування / Акаунти / …», «Товари /
// Відгуки»), so a manager can go one step back. Uses next/navigation (usePathname), next/link, lucide-react icons
// and Payload's useStepNav. Only the places the user's role works with are shown (`jobs`, access/roles): a section
// whose sub-links are all hidden goes, and its link leads to the first one left.
'use client'

import {
  BarChart3,
  CircleHelp,
  FileText,
  MessageSquareWarning,
  House,
  Megaphone,
  Palette,
  Settings,
  ShoppingBag,
  Tag,
  Users,
  type LucideIcon,
} from 'lucide-react'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { useStepNav } from '@payloadcms/ui'
import React, { useEffect } from 'react'

import type { Job } from '@/access/roles'
import {
  C,
  MENU,
  SETTINGS_PAGES,
  type Counts,
  type MenuIcon,
  type MenuSection,
  type MenuSub,
} from '@/lib/admin/menu'

type Sub = Omit<MenuSub, 'badge'> & { badge?: number }
type Section = Omit<MenuSection, 'icon' | 'badge' | 'subs'> & {
  icon: LucideIcon
  badge?: number
  subs?: Sub[]
}

const ICONS: Record<MenuIcon, LucideIcon> = {
  house: House,
  orders: ShoppingBag,
  products: Tag,
  customers: Users,
  marketing: Megaphone,
  content: FileText,
  look: Palette,
  analytics: BarChart3,
  remarks: MessageSquareWarning,
}

// The menu (lib/admin/menu) with this moment's counts and the icons
const sections = (c: Counts): Section[] =>
  MENU.map((s) => ({
    ...s,
    icon: ICONS[s.icon],
    badge: s.badge ? c[s.badge] : undefined,
    subs: s.subs?.map((x) => ({ ...x, badge: x.badge ? c[x.badge] : undefined })),
  }))

// The sections and sub-links this user's jobs cover
function forJobs(list: Section[], jobs: Job[], off: string[]): Section[] {
  const ok = (job?: Job) => !job || jobs.includes(job)
  return list.flatMap((s) => {
    if (!ok(s.job)) return []
    if (!s.subs) return [s]
    const subs = s.subs.filter((x) => ok(x.job) && !(x.feature && off.includes(x.feature)))
    if (!subs.length) return []
    return [{ ...s, subs, href: subs.some((x) => x.href === s.href) ? s.href : subs[0].href }]
  })
}

const SETTINGS = SETTINGS_PAGES

// A link's path covers this page and the pages under it; a link's query (?tab=pages) must match the address too
const under = (path: string, href: string, search?: URLSearchParams | null) => {
  const [base, query] = href.split('?')
  const inPath =
    base === '/admin' ? path === '/admin' : path === base || path.startsWith(`${base}/`)
  if (!inPath || !query || !search) return inPath
  return [...new URLSearchParams(query)].every(([k, v]) => search.get(k) === v)
}

function Badge({ n, quiet }: { n?: number; quiet?: boolean }) {
  if (!n) return null
  return <b className={quiet ? 'shop-nav__count' : 'shop-nav__badge'}>{n}</b>
}

// Breadcrumbs of the shop's own views (custom admin views don't set any)
const OWN_CRUMBS: Record<string, { label: string; url?: string }[]> = {
  '/admin': [],
  '/admin/recovery': [{ label: 'Замовлення', url: `${C}/orders` }, { label: 'Незавершені' }],
  '/admin/customers': [{ label: 'Клієнти' }, { label: 'Покупці' }],
  '/admin/analytics': [{ label: 'Аналітика' }],
  '/admin/settings': [{ label: 'Налаштування' }],
  '/admin/theme': [{ label: 'Вигляд сайту' }],
  '/admin/apps': [{ label: 'Налаштування', url: '/admin/settings' }, { label: 'Додатки' }],
  '/admin/orders/new': [{ label: 'Замовлення', url: `${C}/orders` }, { label: 'Нове замовлення' }],
  '/admin/help': [{ label: 'Довідка' }],
  '/admin/remarks': [{ label: 'Зауваження' }],
  '/admin/assistant': [
    { label: 'Клієнти', url: '/admin/customers' },
    { label: 'Навчання помічника' },
  ],
  '/admin/blog-plan': [{ label: 'Контент', url: `${C}/pages` }, { label: 'План блогу' }],
  '/admin/catalog': [{ label: 'Товари', url: `${C}/products` }, { label: 'Категорії й бренди' }],
  // The plain table of the same page (Payload's list sets no crumbs)
  [`${C}/categories`]: [
    { label: 'Товари', url: `${C}/products` },
    { label: 'Категорії й бренди', url: '/admin/catalog' },
    { label: 'Таблицею' },
  ],
}

// Payload's crumb for a collection list that has the shop's own page instead (a category's form → the tree)
const CRUMB_URL: Record<string, string> = { [`${C}/categories`]: '/admin/catalog' }

// The page one step up from here: Settings for its places, else the section whose sub-link this is
function parentOf(path: string, list: Section[], settingsOn: boolean) {
  if (settingsOn)
    return path === '/admin/settings' ? null : { label: 'Налаштування', url: '/admin/settings' }
  for (const s of list) {
    if (under(path, s.href)) continue
    if ((s.subs ?? []).some((x) => [x.href, ...(x.also ?? [])].some((h) => under(path, h))))
      return { label: s.label, url: s.href }
  }
  return null
}

export function ShopNavClient({
  counts,
  jobs,
  off,
}: {
  counts: Counts
  jobs: Job[]
  off: string[]
}) {
  const path = usePathname()
  const search = useSearchParams()
  const list = forJobs(sections(counts), jobs, off)
  const settingsOn = SETTINGS.some((h) => under(path, h))

  // Each Payload view sets its own breadcrumbs; put the parent in front of them (once). The shop's own views set
  // none, so they get theirs here (else the previous page's crumbs stay)
  const { stepNav, setStepNav } = useStepNav()
  const own = OWN_CRUMBS[path]
  const parent = own ? null : parentOf(path, list, settingsOn)
  useEffect(() => {
    if (own) {
      if (JSON.stringify(stepNav.map((x) => x.label)) !== JSON.stringify(own.map((x) => x.label)))
        setStepNav(own)
      return
    }
    if (stepNav.some((x) => x.url && CRUMB_URL[x.url])) {
      setStepNav(
        stepNav.map((x) => (x.url && CRUMB_URL[x.url] ? { ...x, url: CRUMB_URL[x.url] } : x)),
      )
      return
    }
    if (!parent || !stepNav.length || stepNav[0]?.url === parent.url) return
    setStepNav([parent, ...stepNav])
  }, [path, parent?.url, stepNav]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="shop-nav__list">
      {list.map((s) => {
        const places = [s.href, ...(s.subs ?? []).flatMap((x) => [x.href, ...(x.also ?? [])])]
        const open = !settingsOn && places.some((h) => under(path, h))
        const Icon = s.icon
        // The deepest sub that matches is the current one
        const current = open
          ? (s.subs ?? [])
              .filter((x) => [x.href, ...(x.also ?? [])].some((h) => under(path, h, search)))
              .sort((a, b) => b.href.length - a.href.length)[0]
          : undefined
        return (
          <div className="shop-nav__section" key={s.href}>
            <Link
              aria-current={open && !s.subs ? 'page' : undefined}
              className={`shop-nav__item${open ? ' is-open' : ''}`}
              href={s.href}
            >
              <Icon aria-hidden size={18} strokeWidth={1.8} />
              <span>{s.label}</span>
              <Badge n={s.badge} quiet={s.label === 'Товари'} />
            </Link>
            {open && s.subs && (
              <div className="shop-nav__subs">
                {s.subs.map((x) => (
                  <Link
                    aria-current={current === x ? 'page' : undefined}
                    className={`shop-nav__sub${current === x ? ' is-current' : ''}`}
                    href={x.href}
                    key={x.href}
                  >
                    <span>{x.label}</span>
                    <Badge
                      n={x.badge}
                      quiet={x.href !== '/admin/recovery' && !x.href.endsWith('/chat-threads')}
                    />
                  </Link>
                ))}
              </div>
            )}
          </div>
        )
      })}
      <div className="shop-nav__spacer" />
      <Link
        aria-current={under(path, '/admin/help') ? 'page' : undefined}
        className={`shop-nav__item${under(path, '/admin/help') ? ' is-open' : ''}`}
        href="/admin/help"
      >
        <CircleHelp aria-hidden size={18} strokeWidth={1.8} />
        <span>Довідка</span>
      </Link>
      <Link
        aria-current={settingsOn ? 'page' : undefined}
        className={`shop-nav__item${settingsOn ? ' is-open' : ''}`}
        href="/admin/settings"
      >
        <Settings aria-hidden size={18} strokeWidth={1.8} />
        <span>Налаштування</span>
      </Link>
    </div>
  )
}
