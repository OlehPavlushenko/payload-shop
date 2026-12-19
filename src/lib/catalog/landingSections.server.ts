// The sections a category page renders (components/catalog/CatalogView): its page-builder draft in Next draft mode
// (the theme editor's preview; lib/admin/landingDraft.server), else the live `layout` and `hiddenSections`.
// Uses the Payload Local API. Server only.
import configPromise from '@payload-config'
import { draftMode } from 'next/headers'
import { getPayload } from 'payload'

import { draftLayout, draftOf } from '@/lib/admin/landingDraft.server'
import type { Category } from '@/payload-types'

export async function landingSections(category: Category | null) {
  const draft = draftOf(category?.builderDraft)
  if (draft && (await draftMode()).isEnabled)
    return draftLayout(await getPayload({ config: configPromise }), draft)
  return { layout: category?.layout ?? [], hidden: category?.hiddenSections }
}
