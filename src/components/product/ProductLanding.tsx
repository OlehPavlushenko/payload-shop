// The product landing under the buy box, like the theme's sections/bh-product-landing: the subtitle pill,
// purpose as a big heading and the description as the lead; «Чому обирають» checklist beside the second
// photo; «Як приймати» (or «Як використовувати» for beauty, home and teeth products — the theme decides by
// product type, we by the categories with the same names) as numbered steps on a tinted band; «Що
// всередині» ingredient cards; then the cards Склад / Важливо знати / Результат / Не містить / Поради &
// Зберігання in two columns, and the manufacturer's note. Without landing data: the plain «Опис».
// Server component; uses RichText (Lexical), LandingActives, next/image and lucide icons.
import type { Category, Media, Product } from '@/payload-types'

import { RichText } from '@/components/RichText'
import { cn } from '@/utilities/cn'
import { words } from '@/features/words'
import { Check } from 'lucide-react'
import Image from 'next/image'
import React from 'react'

import { LandingActives } from './LandingActives'

/** Categories mirroring Shopify's product types «Краса», «Для дому», «Здоров’я зубів». */
const CARE_CATEGORIES = ['krasa', 'dlya-domu', 'zdorov-ya-zubiv']

type Lines = { text: string; id?: string | null }[] | null | undefined
type Description = Product['description']

const texts = (lines: Lines) => (lines ?? []).map((l) => l.text.trim()).filter(Boolean)

/** Text of a Lexical node, for comparing a paragraph with the purpose. */
function nodeText(node: unknown): string {
  if (!node || typeof node !== 'object') return ''
  const n = node as { text?: string; children?: unknown[] }
  return (n.text ?? '') + (n.children ?? []).map(nodeText).join('')
}

/** The description without the paragraph that repeats the purpose, and without empty paragraphs. */
function leadOf(description: Description, purpose?: string | null): Description {
  if (!description?.root?.children) return description
  const p = purpose?.trim()
  const children = description.root.children.filter((c) => {
    const t = nodeText(c).trim()
    return t && t !== p
  })
  if (!children.length) return null
  return { ...description, root: { ...description.root, children } }
}

const title = 'mb-6 text-[22px] leading-[1.15] md:text-[28px]'
const cardTitle = 'mb-3 text-lg leading-[1.15] md:text-[21px]'

/** A short UPPERCASE line in the data is a small heading inside a list (like the theme). */
const isHead = (t: string) => t === t.toUpperCase() && t.length < 60 && /\p{Lu}/u.test(t)

/** A composition typed as one long sentence («Склад однієї порції, 9 г: колаген (5000 мг), гліцин (1000 мг), …»)
 *  becomes a list: the part before the colon a small heading, each ingredient its own item (commas inside brackets
 *  stay). One long item can't flow into the second column, so the card's right half stayed empty. */
export function splitComposition(items: string[]): string[] {
  return items.flatMap((t) => {
    if (t.length < 200) return [t]
    const colon = t.indexOf(':')
    const head = colon > 0 && colon < 60 ? t.slice(0, colon).trim() : ''
    const body = head ? t.slice(colon + 1) : t
    const parts: string[] = []
    let depth = 0
    let cur = ''
    const chars = [...body]
    for (const [i, ch] of chars.entries()) {
      if (ch === '(') depth++
      if (ch === ')') depth = Math.max(0, depth - 1)
      // A missing comma: «ананаса (800 мг) метилсульфонілметан» — a new name right after a closed bracket
      if (ch === ' ' && depth === 0 && chars[i - 1] === ')' && /\p{Ll}/u.test(chars[i + 1] ?? '')) {
        parts.push(cur)
        cur = ''
        continue
      }
      if (ch === ',' && depth === 0) {
        parts.push(cur)
        cur = ''
      } else cur += ch
    }
    parts.push(cur)
    const raw = parts.map((x) => x.trim().replace(/\.$/, '')).filter(Boolean)
    // Pieces that belong to the one before: «…ацероли, що містить 25 % вітаміну C» and a sub-list «комплекс
    // екстрактів: сливи, абрикоса, …, ягід обліпихи (28 мг)» (short names up to the one with the amount)
    const clean: string[] = []
    let open = false
    for (const x of raw) {
      const last = clean.length - 1
      if (last >= 0 && (/^(що|який|яка|які|у тому числі|в тому числі)\s/i.test(x) || open)) {
        clean[last] += `, ${x}`
        if (open && x.includes('(')) open = false
        continue
      }
      clean.push(x)
      open = x.includes(':') && !x.includes('(')
    }
    if (clean.length < 4) return [t]
    return [...(head ? [head.toUpperCase()] : []), ...clean]
  })
}

function List({ items, cols }: { items: string[]; cols?: boolean }) {
  return (
    <ul
      className={cn(
        'list-disc pl-4.5 leading-relaxed marker:text-muted-foreground',
        cols || items.length > 8
          ? 'gap-x-10 md:columns-2 [&>li]:mb-1.5 [&>li]:break-inside-avoid'
          : 'grid gap-1.5',
      )}
    >
      {items.map((t, i) =>
        isHead(t) ? (
          <li
            className="-ml-[18px] list-none pt-2 text-xs font-bold tracking-[0.06em] text-muted-foreground first:pt-0"
            key={i}
          >
            {t}
          </li>
        ) : (
          <li key={i}>{t}</li>
        ),
      )}
    </ul>
  )
}

export function ProductLanding({ product }: { product: Product }) {
  const l = product.landing
  const lead = leadOf(product.description, l?.purpose)
  const hasLanding = Boolean(
    l &&
    (l.purpose ||
      l.benefits?.length ||
      l.usage?.length ||
      l.actives?.length ||
      l.composition?.length),
  )

  if (!hasLanding) {
    if (!lead) return null
    return (
      <section aria-labelledby="description-title" className="container py-12 md:py-16">
        {/* The left edge of the other sections (1120 px box), the text at a reading width */}
        <div className="mx-auto max-w-280">
          <div className="max-w-195">
            <h2 className={title} id="description-title">
              Опис
            </h2>
            <RichText
              className="mx-0 max-w-none text-[15px] leading-relaxed text-foreground"
              data={lead}
              enableGutter={false}
            />
          </div>
        </div>
      </section>
    )
  }

  const benefits = texts(l?.benefits)
  const usage = texts(l?.usage)
  const actives = (l?.actives ?? []).filter((a) => a.name)
  const composition = splitComposition(texts(l?.composition))
  const cautions = texts(l?.cautions)
  const results = texts(l?.results)
  const freeFrom = texts(l?.freeFrom)
  const tips = texts(l?.tips)
  const storage = texts(l?.storage)

  const photo = product.gallery?.[1]?.image
  const second = photo && typeof photo === 'object' ? (photo as Media) : undefined
  const care = (product.categories ?? []).some(
    (c) => typeof c === 'object' && CARE_CATEGORIES.includes((c as Category).slug ?? ''),
  )
  const purpose = l?.purpose || product.title
  const compositionWide = composition.join(' ').length > 500
  const hasFacts =
    composition.length ||
    cautions.length ||
    results.length ||
    freeFrom.length ||
    tips.length ||
    storage.length

  return (
    <section aria-label="Про товар" className="container py-12 md:py-16">
      <div className="mx-auto grid max-w-280 gap-[clamp(2rem,4vw,3.5rem)]">
        <header className="grid max-w-195 justify-items-start gap-3.5 md:mx-auto md:justify-items-center md:text-center">
          {l?.subtitle && (
            <p className="rounded-full bg-primary/10 px-3.5 py-1.5 text-xs font-bold tracking-[0.08em] text-balance text-center text-(--brand-ink) uppercase">
              {l.subtitle}
            </p>
          )}
          <h2
            className={cn(
              'text-balance',
              purpose.length > 90
                ? 'text-[22px] leading-[1.2] md:text-[30px]'
                : 'text-[26px] leading-[1.12] md:text-[40px]',
            )}
          >
            {purpose}
          </h2>
          {lead && (
            <RichText
              className="mx-0 max-w-none text-base leading-[1.65] text-pretty text-muted-foreground md:text-[17px] [&_p]:my-0 [&_p+p]:mt-3"
              data={lead}
              enableGutter={false}
              enableProse={false}
            />
          )}
        </header>

        {benefits.length > 0 && (
          <div
            className={cn(
              'grid items-center gap-8',
              second
                ? 'md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] md:gap-[clamp(2rem,5vw,4rem)]'
                : '',
            )}
          >
            {second?.url && (
              <div
                className={cn(
                  'relative aspect-4/3 overflow-hidden rounded-[20px] bg-muted',
                  benefits.length < 4 ? 'md:aspect-square' : 'md:aspect-[4/5]',
                )}
              >
                <Image
                  alt={second.alt || product.title}
                  className="object-cover"
                  fill
                  sizes="(min-width: 1024px) 520px, 100vw"
                  src={second.url}
                />
              </div>
            )}
            <div>
              <h3 className={title}>Чому обирають</h3>
              <ul className={cn('grid', !second && 'md:grid-cols-2 md:gap-x-10')}>
                {benefits.map((b, i) => (
                  <li
                    className="flex items-start gap-3.5 border-t border-border py-3.5 text-base leading-normal text-heading last:border-b md:text-[17px]"
                    key={i}
                  >
                    <span
                      aria-hidden
                      className="-mt-px flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
                    >
                      <Check className="size-3.5" strokeWidth={3} />
                    </span>
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {usage.length > 0 && (
          <div className="rounded-[20px] bg-muted p-[clamp(1.25rem,3vw,2.25rem)]">
            <h3 className={title}>
              {words.usage || (care ? 'Як використовувати' : 'Як приймати')}
            </h3>
            {/* Even rows: 4 steps are 2 × 2 (3 + 1 left the last one stretched across), 3 or 5+ fill rows of 3 */}
            <ol
              className={cn(
                'grid gap-4',
                usage.length === 2 || usage.length === 4
                  ? 'md:grid-cols-2'
                  : usage.length > 1 && 'md:grid-cols-2 lg:grid-cols-3',
              )}
            >
              {usage.map((s, i) => (
                <li className="flex items-start gap-3.5 rounded-2xl bg-background p-6" key={i}>
                  <span
                    aria-hidden
                    className="flex size-8 shrink-0 items-center justify-center rounded-full bg-sale text-sm font-extrabold text-white"
                  >
                    {i + 1}
                  </span>
                  <p className="leading-[1.55]">
                    <span className="sr-only">Крок {i + 1}. </span>
                    {s}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        )}

        {actives.length > 0 && (
          <div>
            <h3 className={title}>Що всередині</h3>
            <LandingActives actives={actives} />
          </div>
        )}

        {hasFacts ? (
          <div className="grid items-start gap-6 md:grid-cols-2">
            {composition.length > 0 && (
              <div
                className={cn(
                  'rounded-[20px] bg-muted p-[clamp(1.25rem,2.2vw,1.75rem)]',
                  compositionWide && 'md:col-span-2',
                )}
              >
                <h3 className={cardTitle}>Склад</h3>
                <List cols={compositionWide} items={composition} />
              </div>
            )}
            {cautions.length > 0 && (
              <div className="rounded-[20px] border border-[#e0a526]/35 bg-[color-mix(in_srgb,#e0a526_12%,var(--background))] p-[clamp(1.25rem,2.2vw,1.75rem)]">
                <h3 className={cardTitle}>Важливо знати</h3>
                <List items={cautions} />
              </div>
            )}
            {results.length > 0 && (
              <div className="rounded-[20px] bg-muted p-[clamp(1.25rem,2.2vw,1.75rem)]">
                <h3 className={cardTitle}>Результат</h3>
                <ul className="grid gap-1.5 leading-relaxed">
                  {results.map((r, i) => (
                    <li className="flex gap-2" key={i}>
                      <span aria-hidden className="font-extrabold text-primary">
                        ✓
                      </span>
                      <span>{r}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {freeFrom.length > 0 && (
              <div className="rounded-[20px] bg-muted p-[clamp(1.25rem,2.2vw,1.75rem)]">
                <h3 className={cardTitle}>Не містить</h3>
                <ul className="flex flex-wrap gap-2">
                  {freeFrom.map((f, i) => (
                    <li
                      className="rounded-full border border-border bg-background px-3 py-1.5 text-sm"
                      key={i}
                    >
                      {f}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {(tips.length > 0 || storage.length > 0) && (
              <div className="rounded-[20px] bg-muted p-[clamp(1.25rem,2.2vw,1.75rem)]">
                {tips.length > 0 && (
                  <>
                    <h3 className={cardTitle}>Поради</h3>
                    <List items={tips} />
                  </>
                )}
                {storage.length > 0 && (
                  <>
                    <h3
                      className={cn(
                        'mb-3 font-sans text-[17px] font-semibold tracking-normal',
                        tips.length > 0 && 'mt-6',
                      )}
                    >
                      Зберігання
                    </h3>
                    <List items={storage} />
                  </>
                )}
              </div>
            )}
          </div>
        ) : null}

        {words.productNote && (
          <p className="text-center text-xs text-muted-foreground">{words.productNote}</p>
        )}
      </div>
    </section>
  )
}
