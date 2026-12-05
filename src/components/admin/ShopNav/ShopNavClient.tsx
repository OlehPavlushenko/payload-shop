// The admin menu's links (client part of ./index): each section with an icon and a badge; the open section (the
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
  House,
  Megaphone,
  Settings,
  ShoppingBag,
  Tag,
  Users,
  type LucideIcon,
} from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useStepNav } from '@payloadcms/ui'
import React, { useEffect } from 'react'

import type { Job } from '@/access/roles'

type Counts = { fresh: number; waiting: number; reviews: number; chats: number }
/** also: other places that count as this link (a category's form for «Категорії й бренди»). */
type Sub = { href: string; label: string; badge?: number; job?: Job; also?: string[] }
type Section = {
  href: string
  label: string
  icon: LucideIcon
  badge?: number
  subs?: Sub[]
  also?: string[]
  job?: Job
}

const C = '/admin/collections'
const G = '/admin/globals'

const sections = (c: Counts): Section[] => [
  { href: '/admin', label: 'Головна', icon: House },
  {
    href: `${C}/orders`,
    label: 'Замовлення',
    icon: ShoppingBag,
    job: 'orders',
    badge: c.fresh,
    subs: [
      { href: `${C}/orders`, label: 'Усі замовлення' },
      { href: '/admin/recovery', label: 'Незавершені', badge: c.waiting },
    ],
  },
  {
    href: `${C}/products`,
    label: 'Товари',
    icon: Tag,
    badge: c.reviews,
    subs: [
      { href: `${C}/products`, label: 'Усі товари' },
      { href: '/admin/catalog', label: 'Категорії й бренди', also: [`${C}/categories`] },
      { href: `${C}/reviews`, label: 'Відгуки', badge: c.reviews, job: 'reviews' },
      { href: `${C}/suppliers`, label: 'Постачальники', job: 'content' },
    ],
  },
  {
    href: '/admin/customers',
    label: 'Клієнти',
    icon: Users,
    job: 'orders',
    badge: c.chats,
    subs: [
      { href: `${C}/chat-threads`, label: 'Чати', badge: c.chats },
      { href: '/admin/customers', label: 'Покупці' },
      { href: `${C}/subscribers`, label: 'Підписники' },
      { href: `${C}/form-submissions`, label: 'Повідомлення з сайту' },
      { href: `${C}/bonus-entries`, label: 'Бонуси' },
    ],
  },
  {
    href: `${C}/discounts`,
    label: 'Маркетинг',
    icon: Megaphone,
    subs: [
      { href: `${C}/discounts`, label: 'Знижки й промокоди', job: 'content' },
      { href: `${C}/gift-cards`, label: 'Подарункові сертифікати', job: 'orders' },
      { href: `${G}/promo`, label: 'Попапи, колесо, пошук', job: 'content' },
      { href: `${G}/quiz`, label: 'Підбір за 30 секунд', job: 'content' },
      { href: `${G}/bundles`, label: 'Набори-конструктори', job: 'content' },
    ],
  },
  {
    href: `${C}/pages`,
    label: 'Контент',
    icon: FileText,
    job: 'content',
    subs: [
      { href: `${C}/pages`, label: 'Сторінки' },
      { href: `${C}/posts`, label: 'Блог' },
      { href: `${C}/shared-content`, label: 'Спільні блоки' },
      { href: `${C}/media`, label: 'Медіа' },
      { href: `${G}/header`, label: 'Шапка й меню' },
      { href: `${G}/footer`, label: 'Підвал' },
    ],
  },
  { href: '/admin/analytics', label: 'Аналітика', icon: BarChart3, job: 'analytics' },
]

// The sections and sub-links this user's jobs cover
function forJobs(list: Section[], jobs: Job[]): Section[] {
  const ok = (job?: Job) => !job || jobs.includes(job)
  return list.flatMap((s) => {
    if (!ok(s.job)) return []
    if (!s.subs) return [s]
    const subs = s.subs.filter((x) => ok(x.job))
    if (!subs.length) return []
    return [{ ...s, subs, href: subs.some((x) => x.href === s.href) ? s.href : subs[0].href }]
  })
}

// Settings: its page and every place it links to (the technical tables included)
const SETTINGS = [
  '/admin/settings',
  `${G}/checkout-settings`,
  `${G}/catalog-filters`,
  `${G}/store-access`,
  `${C}/users`,
  `${C}/redirects`,
  `${C}/forms`,
  `${C}/checkout-drafts`,
  `${C}/exports`,
  `${C}/imports`,
  `${C}/product-stats`,
  `${C}/carts`,
  `${C}/transactions`,
  `${C}/addresses`,
  `${C}/variants`,
  `${C}/variantTypes`,
  `${C}/variantOptions`,
  '/admin/account',
]

const under = (path: string, href: string) =>
  href === '/admin' ? path === '/admin' : path === href || path.startsWith(`${href}/`)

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
  '/admin/help': [{ label: 'Довідка' }],
  '/admin/catalog': [{ label: 'Товари', url: `${C}/products` }, { label: 'Категорії й бренди' }],
  // The plain table of the same page (Payload's list sets no crumbs)
  [`${C}/categories`]: [{ label: 'Товари', url: `${C}/products` }, { label: 'Категорії й бренди', url: '/admin/catalog' }, { label: 'Таблицею' }],
}

// Payload's crumb for a collection list that has the shop's own page instead (a category's form → the tree)
const CRUMB_URL: Record<string, string> = { [`${C}/categories`]: '/admin/catalog' }

// The page one step up from here: Settings for its places, else the section whose sub-link this is
function parentOf(path: string, list: Section[], settingsOn: boolean) {
  if (settingsOn)
    return path === '/admin/settings' ? null : { label: 'Налаштування', url: '/admin/settings' }
  for (const s of list) {
    if (under(path, s.href)) continue
    if ((s.subs ?? []).some((x) => [x.href, ...(x.also ?? [])].some((h) => under(path, h)))) return { label: s.label, url: s.href }
  }
  return null
}

export function ShopNavClient({ counts, jobs }: { counts: Counts; jobs: Job[] }) {
  const path = usePathname()
  const list = forJobs(sections(counts), jobs)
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
      setStepNav(stepNav.map((x) => (x.url && CRUMB_URL[x.url] ? { ...x, url: CRUMB_URL[x.url] } : x)))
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
              .filter((x) => [x.href, ...(x.also ?? [])].some((h) => under(path, h)))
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
      <Link aria-current={under(path, '/admin/help') ? 'page' : undefined} className={`shop-nav__item${under(path, '/admin/help') ? ' is-open' : ''}`} href="/admin/help">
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
