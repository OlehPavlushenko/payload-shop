// Drafts of products, posts and pages that are not on the site yet. Payload writes a draft save (autosave included)
// only to the versions table; the main row keeps what it had when «Створити» was pressed (no title, no price). Every
// query on the main table then misses the draft: the admin products list showed «без фото · ₴», its search and tabs
// didn't find it, and the nightly clean-up (lib/retention.server) took a titled draft for an empty one.
// mirrorUnpublishedDraft (afterChange) copies the latest draft into the main row while the document is NOT published
// (never published, or taken off the site): buyers never read that row (every storefront query asks for published).
// A published document keeps its live row; a draft saved over it stays in versions until «Опублікувати».
// latestDraftTitles tells the clean-up which «empty» drafts really have a title in their latest version.
// Uses the Payload database adapter (payload.db: versions → main row, no hooks, the same transaction via req).
import type { CollectionAfterChangeHook, CollectionSlug, Payload } from 'payload'

export const mirrorUnpublishedDraft: CollectionAfterChangeHook = async ({
  collection,
  doc,
  operation,
  req,
}) => {
  if (operation !== 'update' || doc?._status !== 'draft' || !doc.id) return doc
  const slug = collection.slug as CollectionSlug
  try {
    const main = await req.payload.db.findOne<{ id: number | string; _status?: string }>({
      collection: slug,
      where: { id: { equals: doc.id } },
      select: { _status: true },
      req,
    })
    if (!main || main._status === 'published') return doc
    const { docs } = await req.payload.db.findVersions<Record<string, unknown>>({
      collection: slug,
      where: { and: [{ parent: { equals: doc.id } }, { latest: { equals: true } }] },
      limit: 1,
      pagination: false,
      sort: '-updatedAt',
      req,
    })
    const version = docs[0]?.version
    if (!version) return doc
    const { id: _id, ...data } = version
    // The address is unique on the main table only: a draft named like another document keeps its old address here
    if (typeof data.slug === 'string' && data.slug) {
      const taken = await req.payload.db.findOne<{ id: number | string }>({
        collection: slug,
        where: { and: [{ slug: { equals: data.slug } }, { id: { not_equals: doc.id } }] },
        select: {},
        req,
      })
      if (taken) delete data.slug
    }
    await req.payload.db.updateOne({
      collection: slug,
      id: doc.id,
      data: { ...data, _status: 'draft' },
      req,
      returning: false,
    })
  } catch (e) {
    // The draft itself is saved; the list just shows the older copy until the next save
    req.payload.logger.warn({ err: e, collection: slug, id: doc.id }, 'draft mirror failed')
  }
  return doc
}

/** Ids among `ids` whose latest version has a title (a draft being worked on, not an empty «Створити»). */
export async function latestDraftTitles(
  payload: Payload,
  collection: CollectionSlug,
  ids: (number | string)[],
): Promise<Set<number | string>> {
  if (!ids.length) return new Set()
  const { docs } = await payload.db.findVersions<{ title?: string | null }>({
    collection,
    where: { and: [{ parent: { in: ids } }, { latest: { equals: true } }] },
    limit: ids.length,
    pagination: false,
  })
  return new Set(
    docs.filter((v) => (v.version?.title ?? '').trim()).map((v) => v.parent as number | string),
  )
}
