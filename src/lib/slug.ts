// Addresses (slugs) from Ukrainian and Russian titles: the official Ukrainian transliteration (КМУ 2010, the
// passport one: «Олії для тіла» → «olii-dlia-tila», «Щастя» → «shchastia») and Russian letters (ы, э, ъ), lower
// case, words joined with «-». Payload's own slugify drops Cyrillic (a title became «---»), so the collections'
// slugField() uses shopSlugify, which also keeps the address unique in its collection («…-2», «…-3»), and
// slugAddressLabel (the field and its list column read «Адреса», not «Slug»; a label, not a schema change).
// Plain TypeScript; the slugify hook uses Payload's Local API through req.
import type { CollectionSlug, RowField } from 'payload'
import type { Slugify } from 'payload/shared'

const MAP: Record<string, string> = {
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'h',
  ґ: 'g',
  д: 'd',
  е: 'e',
  є: 'ie',
  ж: 'zh',
  з: 'z',
  и: 'y',
  і: 'i',
  ї: 'i',
  й: 'i',
  к: 'k',
  л: 'l',
  м: 'm',
  н: 'n',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  у: 'u',
  ф: 'f',
  х: 'kh',
  ц: 'ts',
  ч: 'ch',
  ш: 'sh',
  щ: 'shch',
  ь: '',
  ю: 'iu',
  я: 'ia',
  ы: 'y',
  э: 'e',
  ъ: '',
  ё: 'e',
  "'": '',
  ʼ: '',
  '’': '',
}
// At the start of a word є, ї, й, ю, я are written ye, yi, y, yu, ya
const FIRST: Record<string, string> = { є: 'ye', ї: 'yi', й: 'y', ю: 'yu', я: 'ya' }

/** «Олії для тіла» → «olii-dlia-tila». */
export function slugify(text: string): string {
  const lower = String(text ?? '')
    .toLowerCase()
    .replace(/зг/g, 'zgh')
  let out = ''
  for (let i = 0; i < lower.length; i++) {
    const ch = lower[i]
    const start = i === 0 || !/[\p{L}ʼ'’]/u.test(lower[i - 1])
    out += (start && FIRST[ch]) || (ch in MAP ? MAP[ch] : ch)
  }
  return out
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
}

/** slugField's slugify for a collection: transliterated, and «-2», «-3»… when the address is taken by another document. */
export const shopSlugify =
  (collection: CollectionSlug, from = 'title'): Slugify =>
  async ({ data, req, valueToSlugify }) => {
    const base = slugify(String(valueToSlugify ?? (data as Record<string, unknown>)?.[from] ?? ''))
    if (!base) return undefined
    const id = (data as { id?: number | string })?.id
    for (let n = 1; n < 50; n++) {
      const candidate = n === 1 ? base : `${base}-${n}`
      const { totalDocs } = await req.payload.count({
        collection,
        where: {
          and: [{ slug: { equals: candidate } }, ...(id ? [{ id: { not_equals: id } }] : [])],
        },
        overrideAccess: true,
        req,
      })
      if (!totalDocs) return candidate
    }
    return `${base}-${Date.now().toString(36)}`
  }

/** slugField's overrides: the address field is labelled «Адреса» in the form and in list columns. */
export const slugAddressLabel = (row: RowField): RowField => ({
  ...row,
  fields: row.fields.map((f) =>
    'name' in f && f.name === 'slug' && f.type === 'text' ? { ...f, label: 'Адреса сторінки' } : f,
  ),
})
