// POST /next/quiz/ai {answers: number[]} — the quiz's AI pick (lib/ai/quiz.server quizAiPick): {summary, picks:
// [{slug, why}]} or {picks: null} when the AI is off, busy or failed (the page then shows the rule-based pick).
// Answers are indexes into the Quiz global's questions; only same-site requests. Uses lib/http.server ipOf / sameOrigin.
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import type { NextRequest } from 'next/server'

import { quizAiPick } from '@/lib/ai/quiz.server'
import { ipOf, sameOrigin } from '@/lib/http.server'

const none = () => Response.json({ picks: null }, { headers: { 'Cache-Control': 'no-store' } })

export async function POST(req: NextRequest): Promise<Response> {
  if (!sameOrigin(req)) return none()
  const body = (await req.json().catch(() => null)) as { answers?: unknown } | null
  const answers = Array.isArray(body?.answers) ? body.answers : null
  if (
    !answers ||
    answers.length > 6 ||
    !answers.every((n) => Number.isInteger(n) && n >= 0 && n < 8)
  )
    return none()
  const payload = await getPayload({ config: configPromise })
  const res = await quizAiPick(payload, answers as number[], ipOf(req))
  return res ? Response.json(res, { headers: { 'Cache-Control': 'no-store' } }) : none()
}
