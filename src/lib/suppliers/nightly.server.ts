// The nightly job «supplierSync» (payload.config jobs, 05:00): every supplier with «Оновлювати щодня» and a URL is
// read and applied (prices that jump beyond the limit wait for a manager), then a Telegram summary goes to the
// managers (lib/notify.server) when something changed, waits or failed, and the storefront caches are dropped.
// Uses ./sync.server and the Local API; server only.
import type { Payload } from 'payload'

import { notify } from '@/lib/notify.server'
import { absUrl } from '@/lib/seo'

import { runSupplier, type SupplierDoc } from './sync.server'

export async function syncAllSuppliers(payload: Payload) {
  const { docs } = await payload.find({
    collection: 'suppliers',
    where: { autoUpdate: { equals: true } },
    pagination: false,
    depth: 0,
    overrideAccess: true,
  })
  let changed = 0
  for (const s of docs as unknown as SupplierDoc[]) {
    if (!s.sourceUrl) continue
    const { summary } = await runSupplier(payload, s, { mode: 'auto' })
    changed += summary.applied
    payload.logger.info(`[suppliers] ${s.name}: ${JSON.stringify(summary)}`)
    if (summary.applied || summary.held || summary.created || summary.error) {
      await notify(payload, null, {
        title:
          summary.error && !summary.applied
            ? `Постачальник «${s.name}»: прайс не оновився`
            : `Постачальник «${s.name}»: ціни й залишки оновлено`,
        lines: [
          ['Змінено товарів', summary.applied || null],
          ['Нові товари (чернетки — перевірте й опублікуйте)', summary.created || null],
          ['Чекають підтвердження (велика зміна ціни)', summary.held || null],
          ['Не знайдено в магазині', summary.notFound || null],
          ['Помилка', summary.error],
        ],
        buttons: [['Відкрити постачальника', absUrl(`/admin/collections/suppliers/${s.id}`)]],
      })
    }
  }
  if (changed) {
    try {
      const { revalidatePath } = await import('next/cache')
      revalidatePath('/', 'layout')
    } catch {
      /* outside a request: product pages are rendered fresh anyway */
    }
  }
}
