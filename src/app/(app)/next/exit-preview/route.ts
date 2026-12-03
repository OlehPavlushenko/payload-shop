// GET /next/exit-preview: turns Next's draft mode (the admin's live preview) off. Uses next/headers.
import { draftMode } from 'next/headers'

export async function GET(): Promise<Response> {
  const draft = await draftMode()
  draft.disable()
  return new Response('Draft mode is disabled')
}
