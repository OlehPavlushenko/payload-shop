// /llms.txt: the shop in plain Markdown for AI search (ChatGPT, Perplexity, Google AI answers; llmstxt.org): what the
// shop is («Опис магазину для ШІ» from «Пошукові системи й ШІ», else the Footer «about»), its sections with their categories, the brands, delivery and payment (the carriers and
// payment types switched on in «Оформлення замовлення», the free-delivery sum), the info pages and contacts — every
// item a full link. Built from the admin data on each request (cached 1 h). While the shop is closed or in «Режим демо» («Доступ до
// магазину») or AI assistants are blocked there it answers 404. Must live at the app root, like robots.txt.
import configPromise from '@payload-config'
import { getPayload } from 'payload'

import { categoryPath } from '@/lib/categoryPath'
import { CARRIERS, PAYMENTS } from '@/lib/checkout/options'
import { getStoreAccess } from '@/lib/storeAccess.server'

export const revalidate = 3600

const INFO_PAGES = [
  'about-us',
  'delivery-and-payment',
  'return-policy',
  'faqs',
  'contact',
  'certificates',
  'terms-and-conditions',
  'privacy-policy',
]

export async function GET() {
  const access = await getStoreAccess().catch(() => null)
  if (access?.closed || access?.hideFromSearch) return new Response('Not found', { status: 404 })
  const base = (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000').replace(/\/$/, '')
  const name = process.env.SITE_NAME || 'Магазин'
  const payload = await getPayload({ config: configPromise })
  const se = await payload
    .findGlobal({ slug: 'search-engines', overrideAccess: true, depth: 0 })
    .catch(() => null)
  if (se?.aiBots === 'block') return new Response('Not found', { status: 404 })
  const [footer, settings, cats, pages, posts] = await Promise.all([
    payload.findGlobal({ slug: 'footer', overrideAccess: true, depth: 0 }),
    payload.findGlobal({ slug: 'checkout-settings', overrideAccess: true, depth: 0 }),
    payload.find({
      collection: 'categories',
      overrideAccess: true,
      pagination: false,
      depth: 0,
      sort: ['sortOrder', 'title'],
      select: { slug: true, title: true, kind: true, parent: true, description: true, meta: true },
    }),
    payload.find({
      collection: 'pages',
      overrideAccess: true,
      where: { and: [{ slug: { in: INFO_PAGES } }, { _status: { equals: 'published' } }] },
      pagination: false,
      depth: 0,
      select: { slug: true, title: true, meta: true },
    }),
    payload.find({
      collection: 'posts',
      overrideAccess: true,
      where: { _status: { equals: 'published' } },
      sort: '-publishedAt',
      limit: 10,
      depth: 0,
      select: { slug: true, title: true, excerpt: true },
    }),
  ])
  const url = (path: string) => `${base}${path}`
  const one = (s?: string | null) => (s ?? '').replace(/\s+/g, ' ').trim()
  const item = (title: string, path: string, note?: string | null) =>
    `- [${title}](${url(path)})${one(note) ? `: ${one(note)}` : ''}`
  const parentOf = (c: (typeof cats.docs)[number]) =>
    typeof c.parent === 'object' && c.parent ? c.parent.id : (c.parent as number | null | undefined)

  const out: string[] = [`# ${name}`, '']
  const intro = one(se?.llmsIntro) || one(footer.about)
  if (intro) out.push(`> ${intro}`, '')

  out.push('## Каталог', '', item('Усі товари', '/shop'), item('Усі категорії', '/categories'))
  const sections = cats.docs.filter((c) => c.kind === 'section')
  for (const s of sections) {
    out.push(
      item(s.title, categoryPath(s.slug ?? '', s.kind), s.meta?.description || s.description),
    )
    for (const k of cats.docs.filter((c) => parentOf(c) === s.id && c.kind !== 'brand')) {
      out.push(
        `  ${item(k.title, categoryPath(k.slug ?? '', k.kind), k.meta?.description || k.description)}`,
      )
    }
  }
  const collections = cats.docs.filter((c) => c.kind === 'collection')
  if (collections.length) {
    out.push('', '## Добірки', '')
    for (const c of collections)
      out.push(
        item(c.title, categoryPath(c.slug ?? '', c.kind), c.meta?.description || c.description),
      )
  }
  const brands = cats.docs.filter((c) => c.kind === 'brand')
  if (brands.length) {
    out.push('', '## Бренди', '', item('Усі бренди', '/brands'))
    for (const b of brands)
      out.push(
        item(b.title, categoryPath(b.slug ?? '', b.kind), b.meta?.description || b.description),
      )
  }

  const carriers = (settings.carriers ?? []).map((c) => CARRIERS[c]?.label).filter(Boolean)
  const payments = (settings.payments ?? []).map((p) => PAYMENTS[p]?.label).filter(Boolean)
  out.push('', '## Доставка й оплата', '')
  if (carriers.length) out.push(`- Доставка по Україні: ${carriers.join(', ')}.`)
  if (settings.freeShippingFrom)
    out.push(
      `- Безкоштовна доставка від ${new Intl.NumberFormat('uk-UA').format(settings.freeShippingFrom).replace(/\s/g, ' ')} ₴ (у відділення й поштомат).`,
    )
  if (payments.length) out.push(`- Способи оплати: ${payments.join('; ')}.`)

  if (pages.docs.length) {
    out.push('', '## Інформація', '')
    for (const p of INFO_PAGES.map((s) => pages.docs.find((d) => d.slug === s)).filter(
      (p) => !!p,
    )) {
      out.push(item(p.title, `/${p.slug}`, p.meta?.description))
    }
  }
  if (posts.docs.length) {
    out.push('', '## Блог', '')
    for (const p of posts.docs) out.push(item(p.title, `/blog/${p.slug}`, p.excerpt))
  }

  const c = footer.contacts ?? {}
  const contacts = [
    c.phone && `телефон ${c.phone}`,
    c.email && `e-mail ${c.email}`,
    c.hours && `години роботи: ${c.hours}`,
    c.address && `адреса: ${c.address}`,
  ].filter(Boolean)
  if (contacts.length) out.push('', '## Контакти', '', `- ${contacts.join('; ')}.`)

  return new Response(out.join('\n') + '\n', {
    headers: { 'content-type': 'text/plain; charset=utf-8' },
  })
}
