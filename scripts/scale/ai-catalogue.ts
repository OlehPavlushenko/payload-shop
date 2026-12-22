// Scale test check: which products of a big shop the AI gets for a question (lib/ai/catalogue.server) and how long it
// takes, first and repeated. No AI call, read-only. Run: payload run scripts/scale/ai-catalogue.ts (any DATABASE_URL).
import configPromise from '@payload-config'
import { getPayload } from 'payload'

import { catalogueLines } from '@/lib/ai/catalogue.server'

const payload = await getPayload({ config: configPromise })
const needs = [
  { text: 'щось для суглобів до 1000 грн' },
  { text: 'крем для сухої шкіри обличчя' },
  { text: 'млявість зранку' },
  { text: "щось для пам'яті" },
  { text: 'купити омегу' },
  { text: 'хочу кращий сон і спокій' },
  { text: 'стійкі до плям на тканині' },
  { purposes: ['energy'], forms: ['capsules'], maxPrice: 1000, buyableOnly: true },
]
for (const need of needs) {
  const t = performance.now()
  const { text, ids } = await catalogueLines(payload, need)
  const ms = Math.round(performance.now() - t)
  console.log(`\n${JSON.stringify(need)}: ${ids.length} products, ${text.length} chars, ${ms} ms`)
  console.log(
    text
      .split('\n')
      .slice(0, 7)
      .map((l) => l.slice(0, 200))
      .join('\n'),
  )
}
process.exit(0)
