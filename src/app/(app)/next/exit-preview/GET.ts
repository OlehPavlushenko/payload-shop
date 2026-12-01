// Exit-preview handler: turns off Next draft mode.
import { draftMode } from 'next/headers'

export async function GET(): Promise<Response> {
  const draft = await draftMode()
  draft.disable()
  return new Response('Режим чернетки вимкнено')
}
