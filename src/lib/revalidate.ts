// revalidatePath / revalidateTag for Payload hooks — the same calls as next/cache, done twice: now, and again after
// the response is sent (next/server `after`). Payload runs afterChange hooks BEFORE its database transaction commits,
// so a visitor arriving in that moment rebuilt the page from the old data and the cache kept it (a published page
// stayed old for minutes; the page-builder smoke test caught it). The second pass runs once the change is saved.
// Each pass also drops the ready catalogue pages (lib/pageCache).
// Outside a request (scripts, jobs) `after` is unavailable and only the first pass runs.
import {
  revalidatePath as nextRevalidatePath,
  revalidateTag as nextRevalidateTag,
} from 'next/cache'
import { after } from 'next/server'

import { dropPages } from './pageCache'

// A background re-render that started before the save may finish after the second pass and store the old page as
// fresh (seen in the page-builder smoke test under reloads every second): a third pass 3 s later outlasts it
const SETTLE_MS = 3000

function again(fn: () => void) {
  try {
    after(async () => {
      fn()
      await new Promise((resolve) => setTimeout(resolve, SETTLE_MS))
      fn()
    })
  } catch {
    // Not inside a request: nothing to wait for
  }
}

export function revalidatePath(...args: Parameters<typeof nextRevalidatePath>): void {
  const drop = () => {
    nextRevalidatePath(...args)
    dropPages()
  }
  drop()
  again(drop)
}

export function revalidateTag(...args: Parameters<typeof nextRevalidateTag>): void {
  const drop = () => {
    nextRevalidateTag(...args)
    dropPages()
  }
  drop()
  again(drop)
}

export { unstable_cache } from 'next/cache'
