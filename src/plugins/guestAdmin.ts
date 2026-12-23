// The guest admin (lib/guest) in Payload's config; without GUEST_ADMIN=1 the config stays as it is. With it: the cookie
// of /next/guest signs the visitor in as the copy's made-up owner (an auth strategy, no session is written); documents
// aren't locked while someone looks; collections that save an empty draft on «Створити» lose that button (opening the
// form would already write); a REST read is capped at 300 documents and depth 2, so one link can't fill the memory.
// Without locks Payload leaves out its payload-locked-documents table: harmless in production, which never pushes the
// schema (guestMode is off elsewhere). Payload Plugin.
import {
  parseCookies,
  type AuthStrategy,
  type CollectionBeforeOperationHook,
  type CollectionConfig,
  type Plugin,
} from 'payload'

import { GUEST_COOKIE, GUEST_EMAIL, guestMode } from '@/lib/guest'

const strategy: AuthStrategy = {
  name: 'guest',
  authenticate: async ({ headers, payload }) => {
    if (!guestMode() || parseCookies(headers).get(GUEST_COOKIE) !== '1') return { user: null }
    const { docs } = await payload.find({
      collection: 'users',
      where: { email: { equals: GUEST_EMAIL } },
      limit: 1,
      depth: 0,
      pagination: false,
      overrideAccess: true,
    })
    return { user: docs[0] ? { ...docs[0], collection: 'users', _strategy: 'guest' } : null }
  },
}

const autosaves = (c: CollectionConfig) =>
  typeof c.versions === 'object' &&
  typeof c.versions.drafts === 'object' &&
  !!c.versions.drafts.autosave

const capReads: CollectionBeforeOperationHook = ({ args, operation, req }) => {
  if (req.payloadAPI !== 'REST' || operation !== 'read') return args
  const a = args as { limit?: number; depth?: number; pagination?: boolean }
  const all = a.limit === 0 || (a.limit === undefined && a.pagination === false)
  return {
    ...args,
    ...(all || (a.limit ?? 0) > 300 ? { limit: 300 } : {}),
    depth: Math.min(a.depth ?? 2, 2),
  }
}

const forGuest = (c: CollectionConfig): CollectionConfig => ({
  ...c,
  hooks: { ...c.hooks, beforeOperation: [...(c.hooks?.beforeOperation ?? []), capReads] },
  lockDocuments: false,
  ...(autosaves(c) ? { access: { ...c.access, create: () => false } } : {}),
  ...(c.slug === 'users' && typeof c.auth === 'object'
    ? { auth: { ...c.auth, strategies: [...(c.auth.strategies ?? []), strategy] } }
    : {}),
})

export const guestAdmin: Plugin = (config) =>
  guestMode()
    ? {
        ...config,
        collections: (config.collections ?? []).map(forGuest),
        globals: (config.globals ?? []).map((g) => ({ ...g, lockDocuments: false })),
      }
    : config
