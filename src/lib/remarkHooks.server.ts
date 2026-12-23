// Hooks of «Зауваження» (collections/Remarks):
// - remarkBeforeChange: a new remark gets its author, «Нове» and a checked screenshot (a JPEG data URL ≤ SHOT_MAX, else
//   none); later saves keep the screenshot as it was; a new reply gets its author and time (the browser sends only
//   the text); a visitor (public demo) writes only the remark itself;
// - remarkAfterChange: a new remark is sent to the shop's connected Telegram chats.
// Uses access/roles, lib/notify.server, lib/remarks, utilities/getURL.
import type { CollectionAfterChangeHook, CollectionBeforeChangeHook } from 'payload'

import { can } from '@/access/roles'
import { notify } from '@/lib/notify.server'
import { remarkLink, type RemarkReply } from '@/lib/remarks'
import type { Remark } from '@/payload-types'
import { getServerSideURL } from '@/utilities/getURL'

const SHOT = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/
export const SHOT_MAX = 400_000

const nameOf = (user: unknown) => {
  // Never the e-mail: visitors of a public demo read the remarks
  const u = user as { name?: string | null } | null
  return u ? u.name || 'Хтось із команди' : 'Відвідувач сайту'
}

export const remarkBeforeChange: CollectionBeforeChangeHook<Remark> = ({
  data,
  operation,
  originalDoc,
  req,
}) => {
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
}

export const remarkAfterChange: CollectionAfterChangeHook<Remark> = async ({
  doc,
  operation,
  req,
}) => {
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
}
