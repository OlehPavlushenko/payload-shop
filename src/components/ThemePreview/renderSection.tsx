// Server action for the page builder's preview: one section of a page's saved draft, rendered alone (the frame swaps
// it in place through ./sections instead of rendering the whole page again). Reads the draft from the database —
// never block data from the browser — so linked products / categories are filled in as on the page; only in draft
// mode and for staff who edit content (access/roles «content»). null → the frame refreshes the whole page (no such
// section, a quiz + set pair that renders as one, not allowed). Uses the Payload Local API and blocks/RenderBlocks.
// The one Server Action of the project (code-style says no Server Actions): only an action can hand a rendered
// server component to the browser; it reads, never writes, and checks draft mode + the role itself.
'use server'

import configPromise from '@payload-config'
import { draftMode, headers } from 'next/headers'
import { getPayload } from 'payload'
import React from 'react'

import { can } from '@/access/roles'
import { isPair, RenderBlocks, shownBlocks } from '@/blocks/RenderBlocks'
import { visibleSections } from '@/utilities/visibleSections'

export async function renderSection(pageId: number, blockId: string) {
  const { isEnabled } = await draftMode()
  if (!isEnabled || typeof pageId !== 'number' || typeof blockId !== 'string') return null
  const payload = await getPayload({ config: configPromise })
  const { user } = await payload.auth({ headers: await headers() })
  if (!can(user, 'content')) return null
  const page = await payload
    .findByID({
      collection: 'pages',
      id: pageId,
      depth: 2,
      draft: true,
      overrideAccess: true,
      disableErrors: true,
    })
    .catch((err: unknown) => {
      payload.logger.warn({ err, pageId }, 'page builder: a section could not be read')
      return null
    })
  if (!page) return null
  // The same neighbours as on the page (hidden, feature-off and B-only sections out), so a pair is seen as one
  const layout = await shownBlocks(visibleSections(page.layout, page.hiddenSections) ?? [])
  const i = layout.findIndex((b) => b.id === blockId)
  const block = layout[i]
  if (!block || isPair(layout[i - 1], block) || isPair(block, layout[i + 1])) return null
  return {
    rev: page.updatedAt,
    node: <RenderBlocks blocks={[block]} pageTitle={page.title} />,
  }
}
