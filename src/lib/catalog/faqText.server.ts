// Under a catalogue page's grid (components/catalog/CatalogView): the category's FAQ and SEO text with the «Спільні
// блоки» ones before / after the category's own (lib/sharedContent.server), and the FAQPage JSON-LD. A shop without any
// shared blocks yet keeps the theme's FAQ on plain category pages (not on ones with their own layout). /shop and
// search (no category) have neither.
import type { Category } from '@/payload-types'

import {
  FALLBACK_FAQ,
  mergeFaq,
  sharedForCategory,
  type TextPiece,
} from '@/lib/sharedContent.server'

export async function categoryFaqText(category: Category | null, ownLayout: boolean) {
  const shared = category ? await sharedForCategory(category) : null
  const ownFaq = category?.faq ?? []
  const faq = shared ? mergeFaq(ownFaq, shared) : []
  if (shared && !shared.any && !faq.length && !ownLayout) faq.push(...FALLBACK_FAQ)
  const texts: TextPiece[] = [
    ...(shared?.textBefore ?? []),
    ...(category?.seoText ? [{ id: 'own', text: category.seoText }] : []),
    ...(shared?.textAfter ?? []),
  ]
  const faqJsonLd = faq.length
    ? {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: faq.map((q) => ({
          '@type': 'Question',
          name: q.question,
          acceptedAnswer: { '@type': 'Answer', text: q.answer },
        })),
      }
    : null
  return { faq, texts, faqJsonLd }
}
