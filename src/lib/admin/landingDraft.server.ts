// A category landing's page-builder draft (Categories.builderDraft: { layout, hidden }), the same save model as pages:
// the theme editor's «Сторінки» saves every change there (POST /api/categories/:id/builder-draft), the preview frame
// (Next draft mode) shows it, «Опублікувати» copies it into `layout` / `hiddenSections` and clears it.
// saveLandingDraft writes only that column (plain SQL on SQLite: a Local API update would write the whole category
// back — a draft save racing «Опублікувати» or the category form could undo them — and move its updatedAt / sitemap
// lastmod; the Local API with the category's after-save work switched off elsewhere). The draft carries `base`, a
// signature of the live sections it started from (the builder warns when the form changed them since); draftLayout gives the draft as a page reads it: photos, products
// and categories filled in like Payload's own read at depth 1 (its field traversal over the `layout` field) (what a
// category page renders in the preview: lib/catalog/landingSections.server).
// Uses the Payload Local API. Server only.
import {
  afterReadTraverseFields,
  createLocalReq,
  type Field,
  type JsonObject,
  type Payload,
} from 'payload'
import { sql } from '@payloadcms/db-sqlite'

import { sqliteOf } from '@/lib/db/sqlite.server'

export type LandingDraft = { layout: unknown[]; hidden: string[]; base?: string }

/** The stored draft, or null when there is none / it is not one */
export function draftOf(v: unknown): LandingDraft | null {
  if (!v || typeof v !== 'object' || !Array.isArray((v as LandingDraft).layout)) return null
  const d = v as LandingDraft
  return {
    layout: d.layout,
    hidden: Array.isArray(d.hidden) ? d.hidden.filter((x) => typeof x === 'string') : [],
    ...(typeof d.base === 'string' ? { base: d.base.slice(0, 40) } : {}),
  }
}

/** Writes the draft (null clears it); false when there is no such category */
export async function saveLandingDraft(payload: Payload, id: number, draft: LandingDraft | null) {
  const db = sqliteOf(payload)
  if (db) {
    const value = draft ? JSON.stringify(draft) : null
    const rows = await db.all<{ id: number }>(
      sql`update categories set builder_draft = ${value} where id = ${id} returning id`,
    )
    return rows.length > 0
  }
  const found = await payload.findByID({
    collection: 'categories',
    id,
    depth: 0,
    overrideAccess: true,
    disableErrors: true,
    select: { title: true },
  })
  if (!found) return false
  await payload.update({
    collection: 'categories',
    id,
    data: { builderDraft: draft },
    depth: 0,
    overrideAccess: true,
    context: { disableRevalidate: true, skipChangeLog: true, builderDraft: true },
  })
  return true
}

/** The draft's sections ready to render (relations filled in, depth 1), with its hidden ids. */
export async function draftLayout(payload: Payload, draft: LandingDraft) {
  const collection = payload.collections.categories.config
  const field = collection.fields.find((f) => 'name' in f && f.name === 'layout') as Field
  const req = await createLocalReq({}, payload)
  const doc: JsonObject = { layout: structuredClone(draft.layout) }
  const fieldPromises: Promise<void>[] = []
  const populationPromises: Promise<void>[] = []
  afterReadTraverseFields({
    collection,
    context: {},
    currentDepth: 1,
    depth: 1,
    doc,
    draft: false,
    fallbackLocale: null,
    fieldPromises,
    fields: [field],
    findMany: false,
    flattenLocales: true,
    global: null,
    locale: null,
    overrideAccess: true,
    parentIndexPath: '',
    parentPath: '',
    parentSchemaPath: '',
    populationPromises,
    req,
    showHiddenFields: false,
    siblingDoc: doc,
  })
  // Field hooks may add more promises while they run (as Payload's own afterRead does)
  for (let i = 0; i < 20 && (fieldPromises.length || populationPromises.length); i++) {
    await Promise.all(fieldPromises.splice(0))
    await Promise.all(populationPromises.splice(0))
  }
  return { layout: doc.layout as unknown[], hidden: draft.hidden }
}
