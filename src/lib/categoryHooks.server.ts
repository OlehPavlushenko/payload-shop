// Hooks of the categories collection (collections/Categories): dropMenuCache — a category changed, so the header menu
// (and its cached pictures, tag global_header) is built again on the next page; scripts (disableRevalidate, outside
// Next) skip it. Uses lib/revalidate.
import { revalidateTag } from '@/lib/revalidate'

/** A category changed: the menu (and its cached pictures) is built again on the next page (scripts skip it). */
export function dropMenuCache({ req }: { req: { context: Record<string, unknown> } }) {
  if (req.context.disableRevalidate) return
  try {
    revalidateTag('global_header', { expire: 0 })
  } catch {
    // Outside Next (scripts): nothing cached to drop
  }
}
