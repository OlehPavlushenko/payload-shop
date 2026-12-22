// Fills the public offer and the privacy policy (docs/legal/*.md) with the seller's details from data/legal.json and saves
// them as DRAFTS of the pages /terms-and-conditions and /privacy-policy: the owner reads and publishes them in the admin.
// Stops when a detail is missing. Run: PAYLOAD_PUSH=false pnpm payload run scripts/legal-pages.ts
// Uses the Payload Local API and richtext-lexical (markdown → rich text).
import configPromise from '@payload-config'
import { convertMarkdownToLexical, editorConfigFactory } from '@payloadcms/richtext-lexical'
import { existsSync, readFileSync } from 'node:fs'
import { getPayload } from 'payload'

import { longDate } from '@/lib/dates'

const FILE = 'data/legal.json'
const EXAMPLE = {
  seller: 'ФОП Прізвище Ім’я По батькові',
  code: 'РНОКПП',
  address: 'індекс, місто, вулиця, будинок',
  phone: '+380…',
  email: 'shop@…',
  site: 'https://…',
  tax: 'платник єдиного податку, … група, не платник ПДВ',
  refundDays: '3',
}
const PAGES = [
  { slug: 'terms-and-conditions', title: 'Публічна оферта' },
  { slug: 'privacy-policy', title: 'Політика конфіденційності' },
]

if (!existsSync(FILE)) {
  console.log(`Немає ${FILE}. Створіть його за зразком:\n${JSON.stringify(EXAMPLE, null, 2)}`)
  process.exit(1)
}
const given = JSON.parse(readFileSync(FILE, 'utf8')) as Record<string, string>
const missing = Object.keys(EXAMPLE).filter((k) => !given[k]?.trim() || given[k].includes('…'))
if (missing.length) {
  console.log(`У ${FILE} не заповнено: ${missing.join(', ')}`)
  process.exit(1)
}
const values: Record<string, string> = { ...given, date: longDate(new Date().toISOString()) }

const payload = await getPayload({ config: configPromise })
const editorConfig = await editorConfigFactory.default({ config: payload.config })

for (const { slug, title } of PAGES) {
  const markdown = readFileSync(`docs/legal/${slug}.md`, 'utf8')
    .replace(/\r\n/g, '\n')
    .replace(/^<!--[\s\S]*?-->\n/, '')
    .replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
      if (!values[key]) throw new Error(`${slug}: немає значення для {{${key}}}`)
      return values[key]
    })
  const richText = convertMarkdownToLexical({ editorConfig, markdown })
  const data = {
    title,
    slug,
    layout: [{ blockType: 'content' as const, columns: [{ size: 'full' as const, richText }] }],
    _status: 'draft' as const,
  }
  const { docs } = await payload.find({
    collection: 'pages',
    where: { slug: { equals: slug } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
    select: { slug: true },
  })
  const context = { disableRevalidate: true }
  if (docs[0])
    await payload.update({
      collection: 'pages',
      id: docs[0].id,
      // The page keeps its own title and settings; only the text is new
      data: { layout: data.layout, _status: 'draft' },
      draft: true,
      depth: 0,
      overrideAccess: true,
      context,
    })
  else
    await payload.create({
      collection: 'pages',
      data,
      draft: true,
      depth: 0,
      overrideAccess: true,
      context,
    })
  console.log(`«${title}»: чернетку збережено, перевірте й опублікуйте — /admin/collections/pages`)
}
process.exit(0)
