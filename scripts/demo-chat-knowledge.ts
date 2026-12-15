// Demo «База знань» of the chat assistant (collections/ChatKnowledge; read first by lib/chat/ai.server): the questions
// buyers of CHOICE products ask most (gathered from choice.ua and shops selling the brand — see KNOWLEDGE below for the
// topics), answered with this shop's own terms (the «Доставка й оплата», «Повернення», «Питання та відповіді» pages and
// «Оформлення замовлення» settings) and the product pages' own «Як приймати» / «Важливо знати». Re-runnable: an entry
// is matched by its question and updated only while nobody has edited it (source «manual», author «Демо»), so a
// manager's changes stay. With TRY=1 a few answers are tried (≈ 1 cent with Haiku).
// Run: pnpm demo:knowledge (TRY=1 pnpm demo:knowledge — also ask the assistant a few questions)
import config from '@payload-config'
import { getPayload } from 'payload'

import { KNOWLEDGE } from './data/chat-knowledge'

const payload = await getPayload({ config })
const AUTHOR = 'Демо'

const slugs = [...new Set(KNOWLEDGE.map((k) => k.product).filter((s): s is string => Boolean(s)))]
const products = new Map(
  (
    await payload.find({
      collection: 'products',
      where: { slug: { in: slugs } },
      pagination: false,
      depth: 0,
      select: { slug: true },
    })
  ).docs.map((p) => [p.slug, p.id]),
)

let created = 0
let updated = 0
let kept = 0
for (const k of KNOWLEDGE) {
  const product = k.product ? (products.get(k.product) ?? null) : null
  if (k.product && !product) console.warn(`no product ${k.product} — saved as a general answer`)
  const data = {
    question: k.question,
    answer: k.answer,
    product,
    active: true,
    source: 'manual' as const,
    authorName: AUTHOR,
  }
  const old = (
    await payload.find({
      collection: 'chat-knowledge',
      where: { question: { equals: k.question } },
      limit: 1,
      depth: 0,
    })
  ).docs[0]
  if (!old) {
    await payload.create({ collection: 'chat-knowledge', data })
    created++
  } else if (old.authorName === AUTHOR && old.answer !== k.answer) {
    await payload.update({ collection: 'chat-knowledge', id: old.id, data })
    updated++
  } else kept++
}
console.log(
  `knowledge: ${created} new, ${updated} updated, ${kept} kept (${KNOWLEDGE.length} in the demo)`,
)

if (process.argv.includes('--try') || process.env.TRY === '1') {
  const { tryAssistant } = await import('@/lib/chat/ai.server')
  const all = new Map(
    (
      await payload.find({
        collection: 'products',
        pagination: false,
        depth: 0,
        select: { slug: true },
      })
    ).docs.map((p) => [p.slug, p.id]),
  )
  const pid = (slug: string) => all.get(slug) ?? null
  const asks: [string, number | null][] = [
    ['Чи можна повернути протеїн, якщо не сподобався смак?', null],
    ['Я вагітна, можна мені цей колаген?', pid('kolagen-active-morskyi-kolagen')],
    ['Це оригінал? Не підробка?', null],
    ['Скільки треба пити фітокомплекс, щоб був результат?', null],
    ['Хочу купувати дешевше, як стати партнером?', null],
    ['Чим запивати коктейль, молоком чи водою?', pid('mix-protein-control-shake')],
  ]
  for (const [q, p] of asks) {
    const r = await tryAssistant(payload, q, p, null)
    console.log(
      `\n? ${q}\n→ ${r.answer?.text ?? r.reason}\n  [база: ${r.used.map((u) => u.id).join(', ') || '—'}${r.answer?.handoff ? ', передає менеджеру' : ''}]`,
    )
  }
}
process.exit(0)
