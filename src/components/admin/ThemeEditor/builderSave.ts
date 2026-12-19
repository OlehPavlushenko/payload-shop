// The page builder's loading and saving (Payload REST, client) — one model for pages and category landings: the
// live sections (`base`), an unpublished draft the preview shows, «Опублікувати» makes it live, «Скасувати зміни» drops it.
// - Pages keep the draft as Payload versions: an autosave (?draft=true&autosave=true updates the latest autosave
//   version in place, so a builder session is one version); dropping it restores the latest published version
//   (REST POST /versions/:id, one more published version — the REST can't delete one). A draft that also differs
//   outside the sections («Усі поля») is kept when the sections come back to the published ones.
// - Landings keep it in Categories.builderDraft (POST /api/categories/:id/builder-draft, lib/admin/landingDraft.server)
//   with `base`, a signature of the live sections it started from: `stale` when the category form changed them since.
// sectionFrom reads one section of another page (its latest draft) or landing (its live sections) for the chooser's
// «Готові секції». Used by ./usePageBuilder.
import { api } from '@/utilities/api'

import { type Block, type BuilderTarget, type Doc, LOAD, SAVE, docOf, snap } from './builderKit'

type Raw = {
  layout?: unknown
  hiddenSections?: unknown
  builderDraft?: unknown
  _status?: string | null
}
const urlOf = (t: BuilderTarget) => `/api/${t.kind}/${t.id}`
const isPage = (t: BuilderTarget) => t.kind === 'pages'

/** A short signature of a state of the sections (FNV-1a of its JSON) */
export function sigOf(d: Doc | null) {
  let h = 0x811c9dc5
  for (const ch of snap(d)) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193)
  return (h >>> 0).toString(36)
}

/**
 * What the builder starts from: the draft (or the live sections), the live sections, whether a draft is stored, and
 * whether a landing's live sections changed after its draft was made
 */
export async function loadTarget(
  t: BuilderTarget,
): Promise<{ doc: Doc; base: Doc; hasDraft: boolean; stale?: boolean }> {
  if (isPage(t)) {
    const [fresh, live] = await Promise.all(
      ['true', 'false'].map((d) => api<Raw>(`${urlOf(t)}?depth=0&draft=${d}`, undefined, LOAD)),
    )
    return {
      doc: docOf(fresh),
      base: docOf(live),
      // A draft on top of a published page (a never published page has nothing to go back to)
      hasDraft: fresh._status === 'draft' && live._status === 'published',
    }
  }
  const raw = await api<Raw>(`${urlOf(t)}?depth=0`, undefined, LOAD)
  const draft = raw.builderDraft as
    { layout?: unknown; hidden?: unknown; base?: unknown } | null | undefined
  const base = docOf(raw)
  return {
    doc: draft?.layout ? docOf({ layout: draft.layout, hiddenSections: draft.hidden }) : base,
    base,
    hasDraft: !!draft?.layout,
    stale: !!draft?.layout && typeof draft.base === 'string' && draft.base !== sigOf(base),
  }
}

/** `base`: the live sections the draft started from (landings keep its signature) */
export async function saveDraft(t: BuilderTarget, d: Doc, base: Doc | null) {
  if (isPage(t))
    await api(
      `${urlOf(t)}?draft=true&autosave=true&depth=0`,
      { layout: d.layout, hiddenSections: d.hidden },
      SAVE,
    )
  else
    await api(
      `${urlOf(t)}/builder-draft`,
      { layout: d.layout, hidden: d.hidden, base: sigOf(base) },
      {
        method: 'POST',
        fallback: 'Не вдалося зберегти чернетку',
      },
    )
}

/**
 * The draft gone, the live page as it is. `onlyIfSections`: a page's draft that differs outside the sections too
 * stays (returns false).
 */
export async function dropDraft(t: BuilderTarget, onlyIfSections = false): Promise<boolean> {
  if (!isPage(t)) {
    await api(
      `${urlOf(t)}/builder-draft`,
      { clear: true },
      {
        method: 'POST',
        fallback: 'Не вдалося скасувати чернетку',
      },
    )
    return true
  }
  if (onlyIfSections && !(await onlySections(urlOf(t)))) return false
  await restorePublished(t.id)
  return true
}

export async function publishDoc(t: BuilderTarget, d: Doc) {
  await api(
    `${urlOf(t)}?depth=0`,
    {
      layout: d.layout,
      hiddenSections: d.hidden,
      ...(isPage(t) ? { _status: 'published' } : { builderDraft: null }),
    },
    SAVE,
  )
}

/** One section of another page / landing as it is saved there (a page's latest draft), or null if it is gone */
export async function sectionFrom(t: BuilderTarget, id: string): Promise<Block | null> {
  const raw = await api<Raw>(
    `${urlOf(t)}?depth=0${isPage(t) ? '&draft=true' : ''}`,
    undefined,
    LOAD,
  )
  return docOf(raw).layout.find((b) => b.id === id) ?? null
}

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
async function onlySections(url: string) {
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

/** The page back to its latest published version (a page never published: the message says so) */
async function restorePublished(id: number) {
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
