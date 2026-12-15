// «Постачальники»: where a supplier's price list lives (a URL, or a file uploaded in the panel), how to read it
// (format, column names for CSV / Excel), how to turn its prices into ours (as is, or a markup, rounded) and stock
// rules; «Оновлювати щодня» lets the nightly job «supplierSync» apply it at 05:00. The panel (components/admin/
// SupplierSync) previews the changes and applies them through the endpoints below; lastRun keeps the last summary,
// linked the goods matched last time. «Нові товари»: rows that match nothing can become draft products. Products and content managers (job «content») and the owner. Uses
// lib/suppliers/sync.server.
import { routeId } from '@/lib/api.server'
import type { CollectionConfig, Endpoint, PayloadRequest } from 'payload'

import { allow, can } from '@/access/roles'
import { runSupplier, type SupplierDoc } from '@/lib/suppliers/sync.server'

const fail = (message: string, status = 400) => Response.json({ ok: false, message }, { status })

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

const preview: Endpoint = {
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

const apply: Endpoint = {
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
        const { revalidatePath } = await import('next/cache')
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

export const Suppliers: CollectionConfig = {
  slug: 'suppliers',
  labels: { singular: 'Постачальник', plural: 'Постачальники' },
  access: {
    create: allow('content'),
    read: allow('content'),
    update: allow('content'),
    delete: allow('content'),
  },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'sourceUrl', 'autoUpdate', 'updatedAt'],
    description:
      'Прайси постачальників: магазин сам оновлює ціни й залишки товарів за артикулом. Додайте постачальника, вставте посилання на його прайс (YML, CSV чи Excel) або завантажте файл — і натисніть «Перевірити»: спершу побачите, що зміниться.',
  },
  endpoints: [preview, apply],
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'name', type: 'text', label: 'Назва', required: true, admin: { width: '40%' } },
        {
          name: 'sourceUrl',
          type: 'text',
          label: 'Посилання на прайс',
          admin: {
            width: '60%',
            placeholder: 'https://supplier.ua/export/prom.xml',
            description:
              'YML (як для Prom / Rozetka), CSV або Excel за посиланням. Без посилання — завантажуйте файл вручну в панелі нижче.',
          },
        },
      ],
    },
    {
      name: 'syncPanel',
      type: 'ui',
      admin: { components: { Field: '@/components/admin/SupplierSync#SupplierSync' } },
    },
    {
      type: 'collapsible',
      label: 'Як читати файл',
      admin: { initCollapsed: true },
      fields: [
        {
          name: 'format',
          type: 'select',
          label: 'Формат',
          defaultValue: 'auto',
          options: [
            { value: 'auto', label: 'Визначити самостійно' },
            { value: 'yml', label: 'YML / XML (Prom, Rozetka)' },
            { value: 'csv', label: 'CSV' },
            { value: 'xlsx', label: 'Excel (.xlsx)' },
          ],
        },
        {
          name: 'columns',
          type: 'group',
          label: 'Назви стовпців (CSV / Excel)',
          admin: {
            description:
              'Порожньо — знайдемо самі за звичними назвами: «Артикул», «Назва», «Ціна», «Залишок» / «Наявність».',
          },
          fields: [
            {
              type: 'row',
              fields: [
                { name: 'sku', type: 'text', label: 'Артикул', admin: { width: '25%' } },
                { name: 'name', type: 'text', label: 'Назва', admin: { width: '25%' } },
                { name: 'price', type: 'text', label: 'Ціна', admin: { width: '25%' } },
                { name: 'stock', type: 'text', label: 'Залишок', admin: { width: '25%' } },
                {
                  name: 'description',
                  type: 'text',
                  label: 'Опис (для нових товарів)',
                  admin: { width: '50%' },
                },
                {
                  name: 'image',
                  type: 'text',
                  label: 'Фото (для нових товарів)',
                  admin: { width: '50%' },
                },
              ],
            },
          ],
        },
        {
          name: 'matchByName',
          type: 'checkbox',
          label: 'Якщо артикул не збігся — шукати товар за точною назвою',
          defaultValue: false,
        },
      ],
    },
    {
      type: 'collapsible',
      label: 'Ціни',
      fields: [
        { name: 'updatePrice', type: 'checkbox', label: 'Оновлювати ціни', defaultValue: true },
        {
          type: 'row',
          fields: [
            {
              name: 'priceMode',
              type: 'select',
              label: 'Ціна в прайсі — це',
              defaultValue: 'retail',
              options: [
                { value: 'retail', label: 'Роздрібна ціна (ставимо як є)' },
                { value: 'markup', label: 'Закупівельна ціна (додаємо націнку)' },
              ],
              admin: { width: '40%' },
            },
            {
              name: 'markup',
              type: 'number',
              label: 'Націнка, %',
              min: 0,
              admin: { width: '20%', condition: (_, s) => s?.priceMode === 'markup' },
            },
            {
              name: 'rounding',
              type: 'select',
              label: 'Округлення',
              defaultValue: 'uah',
              options: [
                { value: 'uah', label: 'До гривні (1 312,40 → 1 312)' },
                { value: 'nine', label: 'На 9 (1 312 → 1 319)' },
                { value: 'ten', label: 'До десятків (1 312 → 1 310)' },
                { value: 'none', label: 'Без округлення' },
              ],
              admin: { width: '40%' },
            },
          ],
        },
        {
          name: 'maxJump',
          type: 'number',
          label: 'Захист: ціна змінилась більше ніж на, %',
          min: 1,
          admin: {
            placeholder: '50',
            description:
              'Такі зміни не записуються самі — у панелі їх треба підтвердити окремо (помилка в прайсі не обнулить вам ціну). Порожньо — 50%.',
          },
        },
      ],
    },
    {
      type: 'collapsible',
      label: 'Залишки',
      fields: [
        { name: 'updateStock', type: 'checkbox', label: 'Оновлювати залишки', defaultValue: true },
        {
          type: 'row',
          fields: [
            {
              name: 'stockWhenAvailable',
              type: 'number',
              label: 'Якщо в прайсі лише «є в наявності», ставити залишок',
              min: 1,
              admin: {
                width: '50%',
                placeholder: '10',
                description: 'Коли постачальник не пише кількість. Порожньо — 10 шт.',
              },
            },
            {
              name: 'missing',
              type: 'select',
              label: 'Товар зник із прайсу',
              defaultValue: 'keep',
              options: [
                { value: 'keep', label: 'Нічого не змінювати' },
                { value: 'zero', label: 'Поставити залишок 0 (немає в наявності)' },
              ],
              admin: { width: '50%' },
            },
          ],
        },
      ],
    },
    {
      type: 'collapsible',
      label: 'Нові товари',
      fields: [
        {
          name: 'createNew',
          type: 'checkbox',
          label: 'Створювати нові товари з прайсу чернетками',
          admin: {
            description:
              'Позиції, яких немає в магазині (за артикулом і назвою), стануть чернетками: назва, артикул, ціна за правилом вище, залишок, опис, до 5 фото, категорія чи бренд, якщо така назва вже є. На сайті вони не зʼявляться, доки ви їх не перевірите й не опублікуєте. До 50 за раз.',
          },
        },
      ],
    },
    {
      name: 'autoUpdate',
      type: 'checkbox',
      label: 'Оновлювати щодня автоматично (о 05:00, за посиланням)',
      defaultValue: false,
      admin: {
        description:
          'Підозрілі зміни ціни при цьому чекають вашого підтвердження, а підсумок приходить менеджерам у Telegram.',
      },
    },
    { name: 'lastRun', type: 'json', admin: { hidden: true } },
    { name: 'linked', type: 'json', admin: { hidden: true } },
  ],
}
