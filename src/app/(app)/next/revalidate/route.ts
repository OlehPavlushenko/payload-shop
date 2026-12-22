// POST /next/revalidate: lets scripts that write through the Local API outside Next (pnpm shopify:import)
// drop the storefront caches afterwards. Body: { tags?: string[], paths?: string[] }.
// Auth: header `x-revalidate-secret` equal to PAYLOAD_SECRET (compared in constant time). Uses next/cache.
import { timingSafeEqual } from 'node:crypto'
import { revalidatePath, revalidateTag } from 'next/cache'
import type { NextRequest } from 'next/server'

import { dropPages } from '@/lib/pageCache'

const sameSecret = (given: string | null) => {
  const secret = process.env.PAYLOAD_SECRET
  if (!secret || !given) return false
  const a = Buffer.from(given)
  const b = Buffer.from(secret)
  return a.length === b.length && timingSafeEqual(a, b)
}

export async function POST(req: NextRequest): Promise<Response> {
  if (!sameSecret(req.headers.get('x-revalidate-secret'))) {
    return new Response('Forbidden', { status: 403 })
  }

  const body = (await req.json().catch(() => ({}))) as { tags?: unknown; paths?: unknown }
  const tags = Array.isArray(body.tags)
    ? body.tags.filter((t): t is string => typeof t === 'string')
    : []
  const paths = Array.isArray(body.paths)
    ? body.paths.filter((p): p is string => typeof p === 'string')
    : []

  for (const tag of tags) revalidateTag(tag, { expire: 0 })
  for (const path of paths) revalidatePath(path, path === '/' ? 'layout' : undefined)
  dropPages()

  return Response.json({ revalidated: { tags, paths } })
}
