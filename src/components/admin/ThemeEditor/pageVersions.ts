// The page builder's talk with a page's versions (Payload REST, client): whether a draft differs from the published
// page only in its sections, and putting the latest published version back. Used by ./usePageBuilder.
import { api } from '@/utilities/api'

import { LOAD } from './builderKit'

/** Keys sorted at every level, so two copies of a doc compare by content */
const stable = (v: unknown): unknown =>
  Array.isArray(v)
    ? v.map(stable)
    : v && typeof v === 'object'
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map((k) => [k, stable((v as Record<string, unknown>)[k])]),
        )
      : v

const SECTIONS_AND_META = new Set(['layout', 'hiddenSections', 'updatedAt', 'createdAt', '_status'])

/** Whether the page's draft differs from its published version only in the sections (layout, hidden ones) */
export async function onlySections(url: string) {
  try {
    const [draft, live] = await Promise.all(
      ['true', 'false'].map((d) =>
        api<Record<string, unknown>>(`${url}?depth=0&draft=${d}`, undefined, LOAD),
      ),
    )
    const rest = (d: Record<string, unknown>) =>
      JSON.stringify(
        stable(Object.fromEntries(Object.entries(d).filter(([k]) => !SECTIONS_AND_META.has(k)))),
      )
    return rest(draft) === rest(live)
  } catch {
    return false
  }
}

/**
 * The page back to its latest published version: Payload's restore of that version (the page is published again and
 * the draft is gone). A page never published has nothing to go back to: the message says so.
 */
export async function restorePublished(id: number) {
  const q = new URLSearchParams({
    'where[parent][equals]': String(id),
    'where[version._status][equals]': 'published',
    sort: '-updatedAt',
    limit: '1',
    depth: '0',
  })
  const { docs } = await api<{ docs: { id: number | string }[] }>(
    `/api/pages/versions?${q}`,
    undefined,
    LOAD,
  )
  if (!docs[0]) throw new Error('Сторінку ще не публікували — немає до чого повертатися')
  await api(`/api/pages/versions/${docs[0].id}?depth=0`, undefined, {
    method: 'POST',
    fallback: 'Не вдалося повернути опубліковану версію',
  })
}
