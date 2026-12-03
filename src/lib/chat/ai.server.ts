// The AI assistant for the site chat — a seam for later, not used yet. When it is built, answerWithAI() reads the
// thread and the shop's own data (products' specs and FAQ, the delivery & payment page, the shop's settings) and
// returns a short answer, or null to leave the question to a manager; lib/chat.server adds the answer to the
// thread as «AI-помічник». Switched on by the Footer global's chat «AI-помічник» setting (read-only for now) and an
// AI service key in the environment. Today it always returns null.
import type { Payload } from 'payload'

import type { ChatThread } from '@/payload-types'

export async function answerWithAI(_payload: Payload, _thread: ChatThread): Promise<string | null> {
  return null
}
