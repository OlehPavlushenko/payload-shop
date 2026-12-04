// Deep merge of plain objects (used by fields/link and fields/linkGroup to apply overrides): nested objects are
// merged key by key, anything else (arrays included) is replaced by the source's value. Plain TypeScript.

/** Whether the value is a plain object (not null, not an array). */
export function isObject(item: unknown): item is Record<string, unknown> {
  return !!item && typeof item === 'object' && !Array.isArray(item)
}

/** `target` with `source` merged into it (a new object; the inputs are not changed). */
export function deepMerge<T, R>(target: T, source: R): T {
  const output: Record<string, unknown> = { ...(target as object) }
  if (isObject(target) && isObject(source)) {
    Object.keys(source).forEach((key) => {
      if (isObject(source[key])) {
        if (!(key in target)) {
          Object.assign(output, { [key]: source[key] })
        } else {
          output[key] = deepMerge(target[key], source[key])
        }
      } else {
        Object.assign(output, { [key]: source[key] })
      }
    })
  }

  return output as T
}
