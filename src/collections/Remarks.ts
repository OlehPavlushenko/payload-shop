// «Зауваження»: what a tester (or any staff member) noted on a page of the storefront or of the admin (/admin/…) —
// the text, the page, the place
// (lib/remarks RemarkPin), the screen and device, who wrote it, the status (Нове → В роботі → Виправлено / Не баг)
// and a thread of replies. Written from the layer (components/Remarks: storefront, ./Admin in the admin) over the REST API, followed on
// /admin/remarks (components/admin/Remarks). The author and reply names are set here from the signed-in user; a new
// remark sends a Telegram alert to the shop's connected chats (lib/notify.server). Job «remarks» (access/roles).
// REMARKS_PUBLIC=1 (a demo, until it goes live): visitors may also read storefront remarks and add one to a storefront
// page (10 an hour per IP, «Відвідувач сайту»); changing them stays with the team.
// `shot`: the screenshot the layer takes on «Надіслати» (components/Remarks/shot, a JPEG data URL ≤ 400 KB, checked
// here, never changed later); only the team reads it, as a picture at GET /api/remarks/:id/shot (`hasShot` marks it),
// so lists never carry it.
import type { Access, CollectionConfig } from 'payload'

import { allow, allowField, can } from '@/access/roles'
import { ipOf, rateLimit } from '@/lib/http.server'
import { notify } from '@/lib/notify.server'
import { REMARK_STATUSES, remarkLink, type RemarkReply } from '@/lib/remarks'
import { getServerSideURL } from '@/utilities/getURL'

const SHOT = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/
const SHOT_MAX = 400_000

const nameOf = (user: unknown) => {
  const u = user as { name?: string | null; email?: string | null } | null
  return u ? u.name || u.email || 'Хтось із команди' : 'Відвідувач сайту'
}

const publicOn = () => process.env.REMARKS_PUBLIC === '1'
const storefront = (path: unknown) =>
  typeof path === 'string' && path.startsWith('/') && !path.startsWith('/admin')

// The team always; on a public demo anyone, storefront pages only
const readRemarks: Access = ({ req }) =>
  can(req.user, 'remarks') ? true : publicOn() ? { path: { not_like: '/admin' } } : false
const createRemark: Access = ({ req, data }) => {
  if (can(req.user, 'remarks')) return true
  if (!publicOn() || !storefront((data as { path?: unknown } | undefined)?.path)) return false
  return rateLimit(`remark:${ipOf(req)}`, 10, 3600_000)
}

export const Remarks: CollectionConfig = {
  slug: 'remarks',
  labels: { singular: 'Зауваження', plural: 'Зауваження' },
  admin: {
    group: 'Зауваження',
    useAsTitle: 'text',
    defaultColumns: ['text', 'status', 'path', 'authorName', 'createdAt'],
  },
  defaultSort: '-createdAt',
  endpoints: [
    {
      // The screenshot as a picture, for the team (the admin card, the layer)
      path: '/:id/shot',
      method: 'get',
      handler: async (req) => {
        if (!can(req.user, 'remarks'))
          return Response.json({ error: 'Немає доступу' }, { status: 403 })
        const id = Number(req.routeParams?.id)
        const doc = Number.isInteger(id)
          ? await req.payload
              .findByID({
                collection: 'remarks',
                id,
                depth: 0,
                overrideAccess: true,
                select: { shot: true },
              })
              .catch(() => null)
          : null
        const shot = typeof doc?.shot === 'string' ? doc.shot : ''
        if (!shot.startsWith('data:image/jpeg;base64,'))
          return new Response('Немає знімка', { status: 404 })
        return new Response(Buffer.from(shot.slice(shot.indexOf(',') + 1), 'base64'), {
          headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=86400' },
        })
      },
    },
  ],
  access: {
    read: readRemarks,
    create: createRemark,
    update: allow('remarks'),
    delete: allow('owner'),
  },
  hooks: {
    beforeChange: [
      ({ data, operation, originalDoc, req }) => {
        if (operation === 'create') {
          data.author = req.user?.id ?? null
          data.authorName = nameOf(req.user)
          data.status = 'new'
          // A visitor (public demo) only writes the remark itself
          if (!can(req.user, 'remarks')) data.replies = []
          const shot =
            typeof data.shot === 'string' && data.shot.length <= SHOT_MAX && SHOT.test(data.shot)
          data.shot = shot ? data.shot : null
          data.hasShot = shot
        } else {
          // The screenshot is what the author saw: kept as it was
          data.shot = originalDoc?.shot ?? null
          data.hasShot = originalDoc?.hasShot ?? false
        }
        // A new reply gets its author and time here (the browser sends only the text)
        const before = new Set(
          ((originalDoc?.replies ?? []) as RemarkReply[]).map((r) => r.id).filter(Boolean),
        )
        if (Array.isArray(data.replies)) {
          data.replies = (data.replies as RemarkReply[])
            .filter((r) => r && typeof r.text === 'string' && r.text.trim())
            .map((r) =>
              r.id && before.has(r.id)
                ? r
                : {
                    ...r,
                    text: r.text.trim().slice(0, 2000),
                    authorName: nameOf(req.user),
                    at: new Date().toISOString(),
                  },
            )
        }
        return data
      },
    ],
    afterChange: [
      async ({ doc, operation, req }) => {
        if (operation !== 'create') return doc
        await notify(req.payload, null, {
          title: String(doc.path).startsWith('/admin')
            ? '📝 Нове зауваження до адмінки'
            : '📝 Нове зауваження до сайту',
          lines: [
            ['Сторінка', doc.path],
            ['Від', doc.authorName],
            ['Пристрій', doc.device],
            ['Текст', String(doc.text ?? '').slice(0, 500)],
          ],
          buttons: [
            ['Показати на сторінці', `${getServerSideURL()}${remarkLink(doc)}`],
            ['Усі зауваження', `${getServerSideURL()}/admin/remarks`],
          ],
        })
        return doc
      },
    ],
  },
  fields: [
    { name: 'text', type: 'textarea', label: 'Зауваження', required: true, maxLength: 2000 },
    {
      name: 'status',
      type: 'select',
      label: 'Стан',
      defaultValue: 'new',
      index: true,
      options: REMARK_STATUSES.map(({ value, label }) => ({ value, label })),
      admin: { position: 'sidebar' },
    },
    {
      name: 'path',
      type: 'text',
      label: 'Сторінка',
      required: true,
      index: true,
      // A page of this site only (the admin links to it): never «//other.site»
      validate: (v: unknown) =>
        (typeof v === 'string' && /^\/(?!\/)[^\s\\]*$/.test(v) && v.length <= 300) ||
        'Адреса сторінки сайту чи адмінки, напр. /products/…',
      admin: { description: 'Адреса без домену: /products/…' },
    },
    { name: 'url', type: 'text', label: 'Повна адреса', admin: { readOnly: true } },
    { name: 'pin', type: 'json', label: 'Місце на сторінці', admin: { hidden: true } },
    {
      name: 'shot',
      type: 'textarea',
      label: 'Знімок екрана',
      maxLength: SHOT_MAX,
      access: { read: allowField('remarks') },
      admin: { hidden: true },
    },
    { name: 'hasShot', type: 'checkbox', label: 'Є знімок', admin: { hidden: true } },
    {
      name: 'viewportWidth',
      type: 'number',
      label: 'Ширина екрана',
      admin: { readOnly: true, position: 'sidebar' },
    },
    {
      name: 'viewportHeight',
      type: 'number',
      label: 'Висота екрана',
      admin: { readOnly: true, position: 'sidebar' },
    },
    {
      name: 'device',
      type: 'text',
      label: 'Пристрій',
      admin: { readOnly: true, position: 'sidebar' },
    },
    {
      name: 'author',
      type: 'relationship',
      relationTo: 'users',
      label: 'Автор',
      admin: { readOnly: true, position: 'sidebar' },
    },
    {
      name: 'authorName',
      type: 'text',
      label: 'Від кого',
      admin: { readOnly: true, position: 'sidebar' },
    },
    {
      name: 'replies',
      type: 'array',
      label: 'Відповіді',
      labels: { singular: 'Відповідь', plural: 'Відповіді' },
      fields: [
        { name: 'text', type: 'textarea', label: 'Текст', required: true },
        { name: 'authorName', type: 'text', label: 'Від кого', admin: { readOnly: true } },
        {
          name: 'at',
          type: 'date',
          label: 'Коли',
          admin: { readOnly: true, date: { pickerAppearance: 'dayAndTime' } },
        },
      ],
    },
  ],
}
