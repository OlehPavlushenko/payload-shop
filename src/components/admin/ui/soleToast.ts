// One toast for one action: shows ours and, for a short while, closes every other toast — Payload's save is a
// promise toast («Надсилаємо...» that turns into «Збережено.») which resolves only after the form's onSuccess, i.e.
// after the effect that shows ours, so a single dismiss() before it is not enough. Used by ProductPublish
// («Опубліковано — товар на сайті.») and ProductStatus («Товар сховано з сайту…»). Client helper: @payloadcms/ui toast (sonner).
'use client'

import { toast } from '@payloadcms/ui'

const WINDOW_MS = 2500
const STEP_MS = 50

export function soleToast(text: string) {
  toast.dismiss()
  const own = toast.success(text)
  const until = Date.now() + WINDOW_MS
  const sweep = () => {
    for (const t of toast.getToasts()) if (t.id !== own) toast.dismiss(t.id)
    if (Date.now() < until) window.setTimeout(sweep, STEP_MS)
  }
  window.setTimeout(sweep, STEP_MS)
}
