// «Переїзд з іншої платформи» global (shop-import; app «migration» in «Додатки», owner only): the owner gives the old
// shop's export (a file: Prom / Horoshop / Rozetka YML, Prom XLSX / CSV, Horoshop, WooCommerce CSV; or the feed's
// address), reads the report (lib/migration planImport) and presses «Перенести» (runImport in the background; the
// page polls the progress). `state` (hidden json) keeps the last file's name, report and result; the file itself
// waits in data/imports/. Endpoints (owner): GET /state, POST /read (multipart «file» or JSON { url }), POST /run
// { publish, redirects }. The page's panel = components/admin/ShopImportPanel.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

import type { GlobalConfig, PayloadRequest } from 'payload'

import { allow, can } from '@/access/roles'
import { fail } from '@/lib/api.server'
import type { ImportProgress, ImportReport } from '@/lib/migration/import.server'

type Handler = (req: PayloadRequest) => Promise<Response>
const owner =
  (fn: Handler): Handler =>
  async (req) => {
    if (!can(req.user, 'setup')) return fail('Лише для власника чи розробника', 403)
    try {
      return await fn(req)
    } catch (e) {
      return fail((e as Error).message)
    }
  }

export type ImportState = {
  file?: string
  readAt?: string
  report?: ImportReport
  result?: ImportProgress & { at: string; publish: boolean }
}

const DIR = path.join(process.cwd(), 'data', 'imports')
const SOURCE = path.join(DIR, 'source.bin')
const MAX_BYTES = 60 * 1024 * 1024
// One import at a time in this process; the page reads its progress from here
let running: ImportProgress | null = null

async function getState(req: PayloadRequest): Promise<ImportState> {
  const g = (await req.payload.findGlobal({
    slug: 'shop-import',
    depth: 0,
    overrideAccess: true,
  })) as { state?: ImportState | null }
  return g.state ?? {}
}
const setState = (req: PayloadRequest, state: ImportState) =>
  req.payload.updateGlobal({
    slug: 'shop-import',
    overrideAccess: true,
    data: { state } as never,
    context: { disableRevalidate: true },
  })

async function load(name: string) {
  const { readCatalogue } = await import('@/lib/migration/read.server')
  return readCatalogue(await readFile(SOURCE), name)
}

export const ShopImport: GlobalConfig = {
  slug: 'shop-import',
  label: 'Переїзд з іншої платформи',
  access: { read: allow('setup'), update: allow('setup') },
  admin: {
    description:
      'Товари, фото, варіанти, характеристики й категорії зі старого магазину (Prom, Horoshop, Rozetka, WooCommerce) — і переадресації зі старих адрес, щоб не втратити позиції в Google.',
  },
  endpoints: [
    {
      path: '/state',
      method: 'get',
      handler: owner(async (req) => Response.json({ ...(await getState(req)), running })),
    },
    {
      path: '/read',
      method: 'post',
      handler: owner(async (req) => {
        if (running) return fail('Зачекайте: перенесення ще триває.', 409)
        let buf: Buffer
        let name: string
        if ((req.headers.get('content-type') ?? '').includes('multipart/form-data')) {
          const form = await req.formData!()
          const file = form.get('file')
          if (!file || typeof file === 'string') return fail('Додайте файл.')
          if (file.size > MAX_BYTES)
            return fail('Файл більший за 60 МБ — надішліть посилання на фід.')
          buf = Buffer.from(await file.arrayBuffer())
          name = file.name
        } else {
          const { url } = ((await req.json?.().catch(() => ({}))) ?? {}) as { url?: string }
          if (!url) return fail('Додайте файл або посилання на фід.')
          // Redirects checked hop by hop, the body capped (lib/safeFetch.server)
          const { safeFetch } = await import('@/lib/safeFetch.server')
          const r = await safeFetch(url, {
            maxBytes: MAX_BYTES,
            timeoutMs: 90_000,
            userAgent: 'ShopMove/1.0',
          }).catch((e: Error) => e)
          if (r instanceof Error) return fail(r.message)
          if (r.status >= 400) return fail(`Фід не відкрився: ${r.status}`)
          buf = r.buf
          name = r.url.pathname.split('/').pop() || 'feed.xml'
        }
        await mkdir(DIR, { recursive: true })
        await writeFile(SOURCE, buf)
        const cat = await load(name)
        if (!cat.products.length) return fail('У файлі не знайдено жодного товару.')
        const { planImport } = await import('@/lib/migration/import.server')
        const report = await planImport(req.payload, cat)
        const state: ImportState = {
          ...(await getState(req)),
          file: name,
          readAt: new Date().toISOString(),
          report,
        }
        await setState(req, state)
        return Response.json({ ok: true, ...state })
      }),
    },
    {
      path: '/run',
      method: 'post',
      handler: owner(async (req) => {
        if (running) return fail('Перенесення вже триває.', 409)
        const state = await getState(req)
        if (!state.file) return fail('Спершу завантажте файл.')
        const b = ((await req.json?.().catch(() => ({}))) ?? {}) as {
          publish?: boolean
          redirects?: boolean
        }
        const opts = { publish: b.publish !== false, redirects: b.redirects !== false }
        const cat = await load(state.file)
        const { runImport } = await import('@/lib/migration/import.server')
        const payload = req.payload
        running = {
          done: 0,
          total: cat.products.length,
          created: 0,
          updated: 0,
          failed: 0,
          photos: 0,
          redirects: 0,
          errors: [],
          stage: 'Початок',
        }
        // In the background: the page polls /state
        void runImport(payload, cat, opts, (p) => (running = { ...p, errors: [...p.errors] }))
          .then(async (result) => {
            const now = (await payload.findGlobal({
              slug: 'shop-import',
              depth: 0,
              overrideAccess: true,
            })) as { state?: ImportState | null }
            await payload.updateGlobal({
              slug: 'shop-import',
              overrideAccess: true,
              data: {
                state: {
                  ...(now.state ?? {}),
                  result: { ...result, at: new Date().toISOString(), publish: opts.publish },
                },
              } as never,
              context: { disableRevalidate: true },
            })
            // The storefront shows the new goods: drop the cached pages
            const { revalidatePath } = await import('next/cache')
            try {
              revalidatePath('/', 'layout')
            } catch {
              // outside a Next request
            }
          })
          .catch((e) => payload.logger.error(`shop import: ${(e as Error).message}`))
          .finally(() => (running = null))
        return Response.json({ ok: true, running })
      }),
    },
  ],
  fields: [
    {
      name: 'panel',
      type: 'ui',
      admin: { components: { Field: '@/components/admin/ShopImportPanel#ShopImportPanel' } },
    },
    { name: 'state', type: 'json', admin: { hidden: true } },
  ],
}
