// revalidatePath / revalidateTag for Payload hooks — the same calls as next/cache, done twice: now, and again after
// the response is sent (next/server `after`). Payload runs afterChange hooks BEFORE its database transaction commits,
// so a visitor arriving in that moment rebuilt the page from the old data and the cache kept it (a published page
// stayed old for minutes; the page-builder smoke test caught it). The second pass runs once the change is saved.
// Outside a request (scripts, jobs) `after` is unavailable and only the first pass runs.
import { revalidatePath as nextRevalidatePath, revalidateTag as nextRevalidateTag } from 'next/cache'
import { after } from 'next/server'

function again(fn: () => void) {
  try {
    after(fn)
  } catch {
    // Not inside a request: nothing to wait for
  }
}

export function revalidatePath(...args: Parameters<typeof nextRevalidatePath>): void {
  nextRevalidatePath(...args)
  again(() => nextRevalidatePath(...args))
}

export function revalidateTag(...args: Parameters<typeof nextRevalidateTag>): void {
  nextRevalidateTag(...args)
  again(() => nextRevalidateTag(...args))
}

export { unstable_cache } from 'next/cache'
