// GET /next/redirects: the redirects a manager added in the admin («Переадресації», plugin-redirects) as
// { "<from path>": { to, permanent } } for src/proxy.ts. A redirect to a page, product or post resolves to its
// URL (/<slug>, /products/<slug>, /blog/<slug>). Public: these addresses are public anyway.
import configPromise from '@payload-config'
import { getPayload } from 'payload'

export const dynamic = 'force-dynamic'

const path = (u: string) => {
  try {
    const url = new URL(u, 'http://x')
    return url.pathname.replace(/\/+$/, '') || '/'
  } catch {
    return ''
  }
}

export async function GET(): Promise<Response> {
  const payload = await getPayload({ config: configPromise })
  const { docs } = await payload.find({
    collection: 'redirects',
    pagination: false,
    depth: 1,
    overrideAccess: true,
  })
  const map: Record<string, { to: string; permanent: boolean }> = {}
  for (const r of docs) {
    const from = path(r.from ?? '')
    const t = r.to
    let to = ''
    if (t?.type === 'custom') to = t.url ?? ''
    else if (t?.reference && typeof t.reference.value === 'object') {
      const slug = (t.reference.value as { slug?: string }).slug
      to =
        t.reference.relationTo === 'products'
          ? `/products/${slug}`
          : t.reference.relationTo === 'posts'
            ? `/blog/${slug}`
            : `/${slug === 'home' ? '' : slug}`
    }
    if (from && to && from !== path(to)) map[from] = { to, permanent: r.type !== '302' }
  }
  return Response.json(map, { headers: { 'Cache-Control': 'no-store' } })
}
