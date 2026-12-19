// A person's «Мої вигляди» of a list, read on the server so the row is drawn with the page (no jump after a load):
// Payload's own preference «saved-views-<list>» (the one components/admin/ui/SavedViews writes with usePreferences).
// Uses the Payload Local API (one small read by key and user).
import type { Payload } from 'payload'

import { savedViewsKey, type SavedView, type SavedViewsList } from './viewQuery'

export async function loadSavedViews(
  payload: Payload,
  user: { id: number | string; collection?: string } | null | undefined,
  list: SavedViewsList,
): Promise<SavedView[]> {
  if (!user) return []
  const { docs } = await payload
    .find({
      collection: 'payload-preferences',
      where: {
        and: [
          { key: { equals: savedViewsKey(list) } },
          { 'user.value': { equals: user.id } },
          { 'user.relationTo': { equals: user.collection ?? 'users' } },
        ],
      },
      depth: 0,
      limit: 1,
      overrideAccess: true,
    })
    .catch(() => ({ docs: [] }))
  const views = (docs[0]?.value as { views?: unknown } | undefined)?.views
  return Array.isArray(views)
    ? views.filter(
        (v): v is SavedView => !!v && typeof v.name === 'string' && typeof v.query === 'string',
      )
    : []
}
