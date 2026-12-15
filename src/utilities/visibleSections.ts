// The sections of a page / category layout without those hidden in the theme editor's page builder (the doc's
// `hiddenSections`: a json list of block ids). Plain TypeScript.
export const hiddenSet = (hidden: unknown): Set<string> =>
  new Set(Array.isArray(hidden) ? hidden.filter((x): x is string => typeof x === 'string') : [])

export function visibleSections<B extends { id?: string | null }>(
  layout: B[] | null | undefined,
  hidden: unknown,
): B[] {
  const off = hiddenSet(hidden)
  return (layout ?? []).filter((b) => !b.id || !off.has(b.id))
}
