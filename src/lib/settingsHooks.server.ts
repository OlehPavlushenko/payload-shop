// afterChange hooks of settings globals that drop more than their own cached copy (globals/revalidateGlobal does that):
// - revalidateSeoFiles («Доступ до магазину»): /sitemap.xml and /robots.txt (closed / «Режим демо» change them);
// - revalidateBotFiles («Пошукові системи й ШІ»): /robots.txt and /llms.txt;
// - applyAppChoices («Додатки»): puts the switched apps into lib/features' memory and drops the cached pages so a
//   switched app shows or hides at once.
// All skip the cache when the context sets disableRevalidate, and outside a Next request (scripts). Uses
// lib/revalidate, lib/features.
import type { GlobalAfterChangeHook } from 'payload'

import { setAppChoices, setOffered } from '@/lib/features'
import { revalidatePath } from '@/lib/revalidate'

export const revalidateSeoFiles: GlobalAfterChangeHook = ({ doc, req: { context } }) => {
  if (!context.disableRevalidate) {
    try {
      revalidatePath('/sitemap.xml')
      revalidatePath('/robots.txt')
    } catch {
      // outside a Next request (scripts): they call /next/revalidate
    }
  }
  return doc
}

export const revalidateBotFiles: GlobalAfterChangeHook = ({ doc, req: { context } }) => {
  if (!context.disableRevalidate) {
    try {
      revalidatePath('/robots.txt')
      revalidatePath('/llms.txt')
    } catch {
      // outside a Next request (scripts)
    }
  }
  return doc
}

export const applyAppChoices: GlobalAfterChangeHook = ({ doc, req: { context } }) => {
  setAppChoices((doc as { enabled?: unknown }).enabled)
  setOffered((doc as { offered?: unknown }).offered)
  if (!context.disableRevalidate) {
    try {
      revalidatePath('/', 'layout')
    } catch {
      // Outside a Next request (scripts): nothing cached here
    }
  }
  return doc
}
