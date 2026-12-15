// Hides what belongs to a switched-off feature (features/catalog, lib/features) in the admin without changing the
// database, so every client has the same schema and runs the same migrations:
// - its collections and globals: admin.hidden as a function (the owner switches apps while the server runs; gone
//   from the menu, search and links; data stays);
// - its tabs or groups inside a global or a collection (`parts`): admin.condition — set for every client, on or off, so the
//   generated schema never depends on the switch;
// - its layout blocks: every blocks field gets filterOptions that leave them out of the chooser (a block already on
//   a page stays allowed, so the page still saves; the storefront skips it — blocks/RenderBlocks).
// Runs after the other plugins (their collections are there). Payload Plugin; uses lib/features.
import type { Block, CollectionConfig, Config, Field, GlobalConfig, Plugin } from 'payload'

import { FEATURES, type FeatureDef, type FeatureKey } from '@/features/catalog'
import { featureOn } from '@/lib/features'

type BlocksFilter = Extract<
  NonNullable<Extract<Field, { type: 'blocks' }>['filterOptions']>,
  (...a: never[]) => unknown
>
type FilterArgs = Parameters<BlocksFilter>[0]

const keys = Object.keys(FEATURES) as FeatureKey[]
const def = (k: FeatureKey): FeatureDef => FEATURES[k]
const ownerOf = (list: 'collections' | 'globals' | 'blocks', slug: string) =>
  keys.find((k) => def(k)[list]?.includes(slug))
const offBlocks = () =>
  new Set(keys.filter((k) => !featureOn(k)).flatMap((k) => def(k).blocks ?? []))

/** Every blocks field: the chooser leaves out the blocks of features that are off (unless already on the page). */
function withBlockFilter(fields: Field[]): Field[] {
  return fields.map((f) => {
    if (f.type === 'blocks') {
      const own = f.filterOptions
      const slugs = (f.blocks as Block[]).map((b) => b.slug)
      return {
        ...f,
        blocks: (f.blocks as Block[]).map((b) => ({ ...b, fields: withBlockFilter(b.fields) })),
        filterOptions: async (args: FilterArgs) => {
          const base = typeof own === 'function' ? await own(args) : (own ?? true)
          const allowed = base === true ? slugs : base
          const off = offBlocks()
          if (!off.size) return base
          const present = new Set(
            (
              (args.siblingData as Record<string, unknown> | undefined)?.[f.name] as
                { blockType?: string }[] | undefined
            )?.map((b) => b.blockType) ?? [],
          )
          return allowed.filter((s) => !off.has(s) || present.has(s))
        },
      }
    }
    if (f.type === 'tabs')
      return { ...f, tabs: f.tabs.map((t) => ({ ...t, fields: withBlockFilter(t.fields) })) }
    if ('fields' in f && Array.isArray(f.fields))
      return { ...f, fields: withBlockFilter(f.fields) } as Field
    return f
  })
}

/** A global's or collection's named tab or group at `path` («contactButton.chat») gets a condition: shown while the feature is on. */
function withParts(
  fields: Field[],
  parts: { path: string[]; key: FeatureKey }[],
  depth = 0,
): Field[] {
  return fields.map((f) => {
    if (f.type === 'tabs') {
      return {
        ...f,
        tabs: f.tabs.map((t) => {
          const hit = 'name' in t && t.name ? parts.filter((p) => p.path[depth] === t.name) : []
          const done = hit.filter((p) => p.path.length === depth + 1).map((p) => p.key)
          const inner = hit.length ? withParts(t.fields, hit, depth + 1) : t.fields
          return done.length
            ? { ...t, fields: inner, admin: { ...t.admin, condition: () => done.some(featureOn) } }
            : { ...t, fields: inner }
        }),
      }
    }
    if (!('name' in f) || !f.name) return f
    const hit = parts.filter((p) => p.path[depth] === f.name)
    if (!hit.length) return f
    // A part listed by several features shows while any of them is on
    const done = hit.filter((p) => p.path.length === depth + 1).map((p) => p.key)
    const next =
      'fields' in f && Array.isArray(f.fields)
        ? { ...f, fields: withParts(f.fields, hit, depth + 1) }
        : f
    return (
      done.length
        ? { ...next, admin: { ...next.admin, condition: () => done.some(featureOn) } }
        : next
    ) as Field
  })
}

const partsOf = (where: 'global' | 'collection', slug: string) =>
  keys.flatMap((k) =>
    (def(k).parts ?? [])
      .filter((p) => p[where] === slug)
      .map((p) => ({ path: p.path.split('.'), key: k })),
  )

const placeCollection = (c: CollectionConfig): CollectionConfig => {
  const owner = ownerOf('collections', c.slug)
  const parts = partsOf('collection', c.slug)
  return {
    ...c,
    fields: withBlockFilter(parts.length ? withParts(c.fields, parts) : c.fields),
    ...(owner
      ? { admin: { ...c.admin, hidden: () => !featureOn(owner) || c.admin?.hidden === true } }
      : {}),
  }
}

const placeGlobal = (g: GlobalConfig): GlobalConfig => {
  const owner = ownerOf('globals', g.slug)
  const parts = partsOf('global', g.slug)
  return {
    ...g,
    fields: withBlockFilter(parts.length ? withParts(g.fields, parts) : g.fields),
    ...(owner
      ? { admin: { ...g.admin, hidden: () => !featureOn(owner) || g.admin?.hidden === true } }
      : {}),
  }
}

export const features: Plugin = (config: Config): Config => ({
  ...config,
  collections: (config.collections ?? []).map(placeCollection),
  globals: (config.globals ?? []).map(placeGlobal),
})
