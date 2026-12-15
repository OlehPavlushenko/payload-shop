// Seeds «Спільні блоки» once: the theme's collection FAQ (lib/sharedContent.server FALLBACK_FAQ) as the shared
// FAQ «Для всіх категорій» (all categories except brands, after their own questions). Re-runnable: does nothing
// when a block with that title exists. Run: PAYLOAD_PUSH=false pnpm payload run scripts/seed-shared-content.ts
import configPromise from '@payload-config'
import { getPayload } from 'payload'

import { FALLBACK_FAQ } from '@/lib/sharedContent.server'

const TITLE = 'Для всіх категорій'

const payload = await getPayload({ config: configPromise })
const { totalDocs } = await payload.count({
  collection: 'shared-content',
  where: { title: { equals: TITLE } },
})
if (totalDocs) {
  console.log(`«${TITLE}» вже є — нічого не змінено`)
} else {
  await payload.create({
    collection: 'shared-content',
    data: {
      title: TITLE,
      kind: 'faq',
      faq: FALLBACK_FAQ.map(({ question, answer }) => ({ question, answer })),
      target: 'all-categories',
      position: 'after',
      order: 0,
      enabled: true,
    },
  })
  console.log(`Створено «${TITLE}»`)
}
process.exit(0)
