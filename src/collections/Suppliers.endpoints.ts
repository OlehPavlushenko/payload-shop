// Endpoints of «Постачальники» (collections/Suppliers), used by the panel (components/admin/SupplierSync): POST
// /api/suppliers/:id/preview — what the price list would change (the first 500 changes, counts for all); POST
// /api/suppliers/:id/apply — apply it. Both take an optional uploaded file (multipart «file», ≤ 25 MB) and
// «includeSuspicious». Job «content». Uses access/roles, lib/api.server, lib/suppliers/sync.server.
import type { Endpoint, PayloadRequest } from 'payload'

import { can } from '@/access/roles'
import { fail, routeId } from '@/lib/api.server'
import { runSupplier, type SupplierDoc } from '@/lib/suppliers/sync.server'

/** The supplier, the uploaded file (if any) and the «apply suspicious» tick from a multipart request. */
async function input(req: PayloadRequest) {
  if (!can(req.user, 'content')) return { error: fail('Немає доступу', 403) }
  const id = routeId(req)
  const s =
    id &&
    (await req.payload
      .findByID({ collection: 'suppliers', id, depth: 0, overrideAccess: true })
      .catch(() => null))
  if (!s) return { error: fail('Постачальника не знайдено', 404) }
  let file: { buf: Buffer; name: string } | undefined
  let includeSuspicious = false
  const type = req.headers.get('content-type') || ''
  if (type.includes('multipart/form-data') && req.formData) {
    const form = await req.formData()
    const f = form.get('file')
    if (f && typeof f === 'object' && 'arrayBuffer' in f) {
      if (f.size > 25 * 1024 * 1024) return { error: fail('Файл більший за 25 МБ.') }
      file = { buf: Buffer.from(await f.arrayBuffer()), name: (f as File).name || 'file' }
    }
    includeSuspicious = form.get('includeSuspicious') === '1'
  }
  return { s: s as unknown as SupplierDoc, file, includeSuspicious }
}

export const preview: Endpoint = {
  path: '/:id/preview',
  method: 'post',
  handler: async (req) => {
    const i = await input(req)
    if ('error' in i) return i.error!
    const { plan, summary } = await runSupplier(req.payload, i.s, { mode: 'preview', file: i.file })
    if (!plan) return fail(summary.error || 'Не вдалося прочитати прайс')
    // The table shows the first 500 changes; the counts are for all of them
    // New products without the raw row (description, photo links): the preview needs only what it shows
    const newProducts = plan.newProducts.map(({ row: _row, ...p }) => p)
    return Response.json({
      ok: true,
      ...plan,
      newProducts,
      changes: plan.changes.slice(0, 500),
      total: plan.changes.length,
      notFound: plan.notFound.slice(0, 100),
      notFoundTotal: plan.notFound.length,
    })
  },
}

export const apply: Endpoint = {
  path: '/:id/apply',
  method: 'post',
  handler: async (req) => {
    const i = await input(req)
    if ('error' in i) return i.error!
    const { summary } = await runSupplier(req.payload, i.s, {
      mode: 'manual',
      file: i.file,
      includeSuspicious: i.includeSuspicious,
    })
    if (summary.applied || summary.created) {
      try {
        const { revalidatePath } = await import('@/lib/revalidate')
        revalidatePath('/', 'layout')
      } catch {
        /* outside a request: pages refresh on their own schedule */
      }
    }
    return Response.json({
      ok: !summary.error || summary.applied > 0,
      summary,
      message: summary.error,
    })
  },
}
