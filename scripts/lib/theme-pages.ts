// Theme info pages, brand category layouts and list pages from a Shopify (Loyalty) theme, for
// scripts/import-loyalty-theme.ts:
// - Pages: each Shopify page with a templates/page.<suffix>.json (about-us, delivery-and-payment, contact,
//   faqs, certificates, choice, production, uniq, reviews-about-us) → a Pages doc of the same slug whose
//   blocks follow the template's sections (it replaces a page imported from Shopify, e.g. certificates);
//   templates/collection.brand.json → the `brands` page; templates/list-collections.json → `categories`.
// - Categories: a collection with its own template (collection.<handle>.json, e.g. brand pages) → the
//   category's `layout` blocks around the «Товари категорії» marker (main-collection).
// - The contact form «Напишіть нам» (form-builder: name, email, phone, message) for the contact block.
// - Home: «Усі категорії» of the category tiles / list → /categories.
// Sections → blocks: page-header → pageHeader, image-text → imageText (split; video from
// scripts/data/<store>-videos.json) or imageFeatures (features), stats, timeline, promo-grid → promoGrid,
// rich-text → richTextBlock, reviews-wall → reviewsWall, main-contact → contact, faq, trust-bar, brands,
// product-list → productList, blog-posts → postsList, main-list-collections → categoryIndex. Colour
// scheme-2 → the green band. Free shipping is 2 500 ₴ everywhere (the theme says 1000 on some pages).
// Uses the Payload Local API and ./theme, ./media, ./shopify-links.
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { Payload } from 'payload'

import type { Category, Page } from '../../src/payload-types'
import { mediaFromUrl } from './media'
import { COLLECTION_PAGES, shopifyPath } from './shopify-links'
import {
  blocksOf,
  readThemeJson,
  sectionsOf,
  shopImageUrl,
  str,
  type ThemeSection,
  type ThemeTemplate,
} from './theme'

type ShopPage = { handle: string; title: string; body?: string }
type Options = {
  payload: Payload
  themeDir: string
  /** The store CDN files folder (theme images). */
  cdn: string
  /** Store key for scripts/data/<store>-videos.json, e.g. bioharmony-demo. */
  storeKey: string
  pages: ShopPage[]
  context?: Record<string, unknown>
}

type PageBlock = Page['layout'][number]
type CategoryBlock = NonNullable<Category['layout']>[number]

// Shopify page handles whose template suffix differs from the handle.
const PAGE_TEMPLATE_ALIASES: Record<string, string> = { 'delivery-and-payment': 'delivery' }
// Collection handles whose template suffix is not the handle (with or without dashes).
const CATEGORY_TEMPLATE_ALIASES: Record<string, string> = {
  'dobra-izha': 'izha',
  'white-mandarin': 'wm',
}
// Theme templates of pages that are not Shopify pages here.
const EXTRA_PAGES = [
  { slug: 'brands', title: 'Бренди', template: 'collection.brand.json' },
  { slug: 'categories', title: 'Категорії', template: 'list-collections.json' },
]
const CONTACT_FORM_TITLE = 'Напишіть нам'

/** The theme's free-shipping threshold is 2 500 ₴; some pages still say 1000. The theme promises SMS, which this
 *  shop doesn't send (the ТТН goes to Telegram and e-mail, bank details are on the thank-you page and in the letter). */
const fixText = (s: string) =>
  s
    .replace(/1\s?000\s*(грн|₴)/g, '2 500 ₴')
    .replace(
      'Реквізити надішлемо в SMS після оформлення замовлення.',
      'Реквізити покажемо одразу після оформлення й надішлемо на пошту.',
    )
    .replace('надішлемо SMS з номером ТТН', 'надішлемо номер ТТН на пошту й у Telegram')
    .replace(/^SMS з номером ТТН$/, 'Номер ТТН на пошту й у Telegram')

const entities: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  nbsp: ' ',
  '#39': "'",
}
/** Theme rich text → paragraphs separated by a blank line, <strong> → **bold**. */
function paragraphs(html: unknown): string | null {
  const text = str(html)
    .replace(/<\/?(strong|b)>/g, '**')
    .replace(/<br\s*\/?>/g, '\n')
    .replace(/<\/(p|li|h\d)>/g, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&(\w+|#\d+);/g, (m, e) => entities[e] ?? m)
    .split(/\n\s*\n/)
    .map((p) => p.replace(/[ \t]+/g, ' ').trim())
    .filter(Boolean)
    .join('\n\n')
  return text ? fixText(text) : null
}
const line = (v: unknown) => (str(v) ? fixText(str(v)) : null)
const ratioOf = (v: unknown, allowed: string[], fallback: string) => {
  const r = str(v).replace(/\s/g, '')
  return allowed.includes(r) ? r : fallback
}
const background = (s: Record<string, unknown>) =>
  str(s.color_scheme) === 'scheme-2' ? 'secondary' : 'none'

export async function importThemePages({
  payload,
  themeDir,
  cdn,
  storeKey,
  pages,
  context = {},
}: Options) {
  const log = (msg: string) => payload.logger.info(`theme pages: ${msg}`)
  const { docs: categories } = await payload.find({
    collection: 'categories',
    pagination: false,
    select: { slug: true },
  })
  const handles = new Set(categories.map((c) => c.slug))
  const categoryId = (handle: unknown) => categories.find((c) => c.slug === str(handle))?.id ?? null
  const path = (url: unknown) => (str(url) ? shopifyPath(str(url), handles) : null)
  const image = async (ref: unknown, alt: string) => {
    const url = shopImageUrl(ref, cdn)
    return url ? mediaFromUrl(payload, url, alt || 'Фото') : null
  }

  const videosFile = resolve('scripts/data', `${storeKey}-videos.json`)
  const videos: Record<string, { mp4: string }> = existsSync(videosFile)
    ? JSON.parse(readFileSync(videosFile, 'utf8')).videos
    : {}
  const video = async (ref: unknown, alt: string) => {
    const name = str(ref).match(/^shopify:\/\/files\/videos\/(.+)$/)?.[1]
    const src = name ? videos[name]?.mp4 : null
    if (name && !src) payload.logger.warn(`theme pages: no URL for video ${name} in ${videosFile}`)
    return src ? mediaFromUrl(payload, src, alt || 'Відео', { prefix: 'video' }) : null
  }

  // ── The contact form ─────────────────────────────────────────────────────────────────────────────
  const formData = {
    title: CONTACT_FORM_TITLE,
    submitButtonLabel: 'Надіслати',
    confirmationType: 'message' as const,
    confirmationMessage: {
      root: {
        type: 'root',
        format: '' as const,
        indent: 0,
        version: 1,
        direction: 'ltr' as const,
        children: [
          {
            type: 'paragraph',
            format: '' as const,
            indent: 0,
            version: 1,
            direction: 'ltr' as const,
            textFormat: 0,
            children: [
              {
                type: 'text',
                text: 'Дякуємо! Ми відповімо протягом дня.',
                format: 0,
                detail: 0,
                mode: 'normal',
                style: '',
                version: 1,
              },
            ],
          },
        ],
      },
    },
    fields: [
      { blockType: 'text' as const, name: 'name', label: 'Імʼя', width: 50, required: false },
      {
        blockType: 'email' as const,
        name: 'email',
        label: 'Електронна пошта',
        width: 50,
        required: true,
      },
      { blockType: 'text' as const, name: 'phone', label: 'Телефон', width: 100, required: false },
      {
        blockType: 'textarea' as const,
        name: 'message',
        label: 'Повідомлення',
        width: 100,
        required: true,
      },
    ],
  }
  const existingForm = await payload.find({
    collection: 'forms',
    where: { title: { equals: CONTACT_FORM_TITLE } },
    limit: 1,
    depth: 0,
  })
  const formId = existingForm.docs[0]
    ? (
        await payload.update({
          collection: 'forms',
          id: existingForm.docs[0].id,
          data: formData as never,
        })
      ).id
    : (await payload.create({ collection: 'forms', data: formData as never })).id

  // ── Sections → blocks ────────────────────────────────────────────────────────────────────────────
  const skipped: string[] = []
  async function toBlock(
    section: ThemeSection,
    pageTitle: string,
  ): Promise<PageBlock | CategoryBlock | null> {
    const s = section.settings ?? {}
    const blocks = blocksOf(section)
    switch (section.type) {
      case 'page-header':
        return {
          blockType: 'pageHeader',
          heading: line(s.heading) || pageTitle,
          text: paragraphs(s.text),
          breadcrumbs: s.breadcrumbs !== false,
        }
      case 'image-text': {
        const heading = line(s.heading) ?? ''
        if (str(s.layout) === 'features') {
          return {
            blockType: 'imageFeatures',
            eyebrow: line(s.eyebrow),
            heading,
            text: paragraphs(s.text)?.replace(/\n\n/g, ' ') ?? null,
            // The theme's about-us-cta is a blurred backdrop for a text banner — beside features it read as an empty
            // box, so the photo column gets a real photo
            image: await image(
              /about-us-cta/.test(str(s.image) ?? '')
                ? 'shopify://shop_images/home_about.webp'
                : s.image,
              heading,
            ),
            imagePosition: str(s.image_position) === 'left' ? 'left' : 'right',
            // The theme's stock photos (a woman in the grass beside «Як оплатити») say nothing about delivery or
            // payment: those sections get a drawn picture that fits (components/InfoVisual)
            visual: /оплат/i.test(heading)
              ? 'payment'
              : /доставк|відправ/i.test(heading)
                ? 'delivery'
                : /виробляємо|якіст/i.test(heading)
                  ? 'quality'
                  : /означає/i.test(heading)
                    ? 'brands'
                    : null,
            features: blocks.map((b) => ({
              icon: str(b.settings?.icon) as never,
              title: line(b.settings?.title) ?? '',
              text: line(b.settings?.text),
            })),
            buttonLabel: line(s.button_label),
            buttonUrl: path(s.button_link),
          }
        }
        const width = str(s.image_width)
        return {
          blockType: 'imageText',
          image: await image(s.image, heading),
          // Stock photos beside «офіційний партнер» / «провідник у світ турботи» → drawn pictures (components/InfoVisual)
          visual: /офіційн\S* партнер/i.test(heading)
            ? 'partner'
            : /провідник/i.test(heading)
              ? 'range'
              : /завод/i.test(heading)
                ? 'factory'
                : /патент/i.test(heading)
                  ? 'sprout'
                  : null,
          video: await video(s.video, heading),
          imagePosition: str(s.image_position) === 'right' ? 'right' : 'left',
          imageWidth: width === 'small' || width === 'large' ? width : 'medium',
          ratio: ratioOf(s.ratio, ['1', '4/3', '4/5'], '1') as never,
          eyebrow: line(s.eyebrow),
          heading,
          text: paragraphs(s.text),
          buttonLabel: line(s.button_label),
          buttonUrl: line(s.button_label) ? path(s.button_link) : null,
          background: background(s),
        }
      }
      case 'stats':
        return {
          blockType: 'stats',
          eyebrow: line(s.eyebrow),
          heading: line(s.heading),
          text: paragraphs(s.text),
          items: blocks.map((b) => ({
            value: fixText(str(b.settings?.value)),
            label: line(b.settings?.label) ?? '',
            note: line(b.settings?.text),
          })),
          background: background(s),
        }
      case 'timeline':
        return {
          blockType: 'timeline',
          eyebrow: line(s.eyebrow),
          heading: line(s.heading),
          steps: blocks.map((b) => ({
            year: line(b.settings?.year),
            title: line(b.settings?.title) ?? '',
            text: line(b.settings?.text),
          })),
          // «Від зерна до суперфуду»: a grain that sprouts step by step beside the steps (blocks/Timeline/Growth)
          visual: /зерн/i.test(line(s.heading) ?? '') ? ('growth' as const) : null,
          background: background(s),
        }
      case 'promo-grid': {
        const items = []
        for (const b of blocks) {
          const st = b.settings ?? {}
          const img = await image(st.image, str(st.heading) || line(s.heading) || pageTitle)
          if (!img) continue
          items.push({
            image: img,
            eyebrow: line(st.eyebrow),
            heading: line(st.heading),
            text: line(st.text),
            buttonLabel: line(st.button_label),
            url: path(st.button_link),
          })
        }
        return {
          blockType: 'promoGrid',
          heading: line(s.heading),
          cardLayout: str(s.card_layout) === 'overlay' ? 'overlay' : 'stacked',
          ratio: ratioOf(s.ratio, ['1', '4/3', '4/5', '16/9'], '4/3') as never,
          items,
          background: background(s),
        }
      }
      case 'rich-text':
        if (str(s.source) && str(s.source) !== 'custom') return null // the collection's text: the shop page shows it
        return {
          blockType: 'richTextBlock',
          heading: line(s.heading),
          text: paragraphs(s.text),
          alignment: str(s.alignment) === 'center' ? 'center' : 'left',
          size: str(s.text_size) === 'small' ? 'small' : 'regular',
          collapse: s.collapse === true,
          // «Напишіть нам у Viber чи Telegram…» gets the buttons it talks about
          contactButtons: /viber|telegram/i.test(str(s.text) ?? '') || undefined,
          background: background(s),
        }
      case 'reviews-wall':
        return {
          blockType: 'reviewsWall',
          eyebrow: line(s.eyebrow),
          heading: line(s.heading),
          text: paragraphs(s.text),
          rating: line(s.rating),
          count: line(s.count),
          reviews: blocks.map((b) => ({
            stars: Number(b.settings?.rating) || 5,
            title: line(b.settings?.title),
            text: line(b.settings?.text) ?? '',
            author: line(b.settings?.author) ?? '',
            detail: line(b.settings?.detail),
          })),
          background: background(s),
        }
      case 'main-contact':
        return {
          blockType: 'contact',
          image: await image(s.image, 'Контакти'),
          // A drawn talk with the manager instead of the theme's product photo (components/InfoVisual)
          visual: 'chat',
          formHeading: line(s.form_heading) || CONTACT_FORM_TITLE,
          form: formId,
        }
      case 'faq':
        return {
          blockType: 'faq',
          // One FAQ look across the shop (home, product, category, info pages): split, on the beige card
          layout: 'split',
          openFirst: s.open_first === true,
          eyebrow: line(s.eyebrow),
          heading: line(s.heading),
          text: paragraphs(s.text)?.replace(/\n\n/g, ' ') ?? null,
          buttonLabel: line(s.button_label),
          buttonUrl: path(s.button_link),
          questions: blocks.map((b) => ({
            question: line(b.settings?.question) ?? '',
            answer: paragraphs(b.settings?.answer)?.replace(/\n\n/g, ' ') ?? '',
          })),
          background: 'card',
        }
      case 'trust-bar':
        return {
          blockType: 'trustBar',
          items: blocks.map((b) => ({
            icon: str(b.settings?.icon) as never,
            title: line(b.settings?.title) ?? '',
            text: line(b.settings?.text),
          })),
        }
      case 'brands': {
        const items = []
        for (const b of blocks) {
          const name = str(b.settings?.name)
          items.push({
            logo: await image(b.settings?.image, name),
            name,
            url: path(b.settings?.link),
          })
        }
        return {
          blockType: 'brands',
          heading: line(s.heading),
          linkLabel: line(s.link_label),
          linkUrl: path(s.link),
          columns: Number(s.columns) === 3 ? '3' : '6',
          muted: s.muted === true,
          items,
        }
      }
      case 'product-list': {
        const category = categoryId(s.collection)
        if (!category) return null
        const kind = str(s.layout)
        return {
          blockType: 'productList',
          heading: line(s.heading),
          linkLabel: line(s.link_label),
          category,
          layout: kind === 'slider' || kind === 'banner' ? kind : 'grid',
          limit: Number(s.limit) || 8,
        }
      }
      case 'blog-posts':
        return {
          blockType: 'postsList',
          heading: line(s.heading),
          linkLabel: line(s.link_label),
          limit: Number(s.limit) || 4,
        }
      case 'main-list-collections':
        return { blockType: 'categoryIndex', hidden: null }
      case 'main-collection':
        return {
          blockType: 'catalogGrid',
          perPage: Number(s.products_per_page) || 24,
          density: s.show_density !== false,
        }
      default:
        skipped.push(section.type)
        return null
    }
  }

  async function layoutOf(file: string, title: string) {
    const out: (PageBlock | CategoryBlock)[] = []
    for (const section of sectionsOf(readThemeJson<ThemeTemplate>(themeDir, `templates/${file}`))) {
      const block = await toBlock(section, title)
      if (block) out.push(block)
    }
    return out
  }

  // ── Pages ────────────────────────────────────────────────────────────────────────────────────────
  const targets: { slug: string; title: string; template: string }[] = []
  for (const pg of pages) {
    const file = `page.${PAGE_TEMPLATE_ALIASES[pg.handle] ?? pg.handle}.json`
    if (existsSync(join(themeDir, 'templates', file)))
      targets.push({ slug: pg.handle, title: pg.title, template: file })
  }
  targets.push(...EXTRA_PAGES.filter((p) => existsSync(join(themeDir, 'templates', p.template))))

  const done: string[] = []
  for (const t of targets) {
    const layout = (await layoutOf(t.template, t.title)) as PageBlock[]
    if (!layout.length) continue
    // «Відгуки про нас» shows the shop's real reviews as a wall with a summary, not the theme's typed-in samples
    if (t.slug === 'reviews-about-us')
      for (const b of layout)
        if (b.blockType === 'reviewsWall')
          Object.assign(b, {
            source: 'shopWall',
            limit: 16,
            text: 'Справжні відгуки покупців — з фото та позначкою перевіреної покупки.',
          })
    // «Питання та відповіді»: the questions are the page itself — no card under the header band and no second
    // heading repeating the page's h1 (the text and the consultant card stay)
    if (t.slug === 'faqs')
      for (const b of layout)
        if (b.blockType === 'faq')
          Object.assign(b, { background: 'none', eyebrow: null, heading: null })
    const header = layout.find((b) => b.blockType === 'pageHeader') as
      Extract<PageBlock, { blockType: 'pageHeader' }> | undefined
    await payload.delete({ collection: 'pages', where: { slug: { equals: t.slug } }, context })
    await payload.create({
      collection: 'pages',
      context,
      data: {
        title: t.title,
        slug: t.slug,
        _status: 'published',
        hero: { type: 'none' },
        layout,
        meta: {
          title: t.title,
          description: header?.text?.replace(/\*\*/g, '').replace(/\n+/g, ' ') ?? null,
        },
      },
    })
    done.push(t.slug)
  }
  log(`pages: ${done.join(', ')}`)

  // ── Categories with their own template (brand pages) ─────────────────────────────────────────────
  const brandDone: string[] = []
  for (const c of categories) {
    const handle = c.slug ?? ''
    const file = [CATEGORY_TEMPLATE_ALIASES[handle], handle, handle.replace(/-/g, '')]
      .filter(Boolean)
      .map((n) => `collection.${n}.json`)
      .find((f) => !COLLECTION_PAGES[handle] && existsSync(join(themeDir, 'templates', f)))
    if (!file) continue
    const layout = (await layoutOf(file, handle)).filter(
      (b) => b.blockType !== 'pageHeader',
    ) as CategoryBlock[]
    // The catalogue header is already a beige band: a brand story right under it on beige too merged into one
    // huge band with an empty gap under the title (2026-12-04), so the first image-text sits on white
    const first = layout[0] as { blockType?: string; background?: string } | undefined
    if (first?.blockType === 'imageText') first.background = 'none'
    await payload.update({ collection: 'categories', id: c.id, data: { layout }, context })
    brandDone.push(`${handle} (${file})`)
  }
  log(`category layouts: ${brandDone.join(', ') || 'none'}`)

  // ── Home: «Усі категорії» → the category list page ──────────────────────────────────────────────
  const home = (
    await payload.find({
      collection: 'pages',
      where: { slug: { equals: 'home' } },
      limit: 1,
      depth: 0,
    })
  ).docs[0]
  if (home) {
    const layout = home.layout.map((b) =>
      (b.blockType === 'categoryTiles' || b.blockType === 'categoryList') &&
      (!b.linkUrl || b.linkUrl === '/shop')
        ? { ...b, linkUrl: '/categories' }
        : b,
    )
    await payload.update({ collection: 'pages', id: home.id, data: { layout }, context })
  }

  if (skipped.length) log(`skipped sections: ${[...new Set(skipped)].join(', ')}`)

  // The running storefront drops its cached copies of these pages (this runs outside Next).
  const serverUrl = process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000'
  await fetch(`${serverUrl}/next/revalidate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-revalidate-secret': process.env.PAYLOAD_SECRET ?? '',
    },
    body: JSON.stringify({ paths: ['/', '/shop', ...done.map((slug) => `/${slug}`)] }),
  }).catch(() => null)
  return { pages: done, categories: brandDone }
}
