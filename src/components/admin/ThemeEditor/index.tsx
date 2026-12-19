// «Тема сайту» editor (/admin/theme, a custom view, job content): the theme global (globals/SiteTheme) and the
// logo / favicon of the Header global on one page, with the storefront live in a frame beside the controls. Loads the
// saved values, a product for the «Товар» preview page, and hands them to ./Editor (client). ui/AdminPage frame.
// «Сторінки» (./PageBuilder): the pages and the category landings with their own layout, the blocks each can take
// (lib/admin/sections.server blockCatalog), the draft preview secret (utilities/generatePreviewPath) and which sections
// are A/B variants (ab-tests.sections); each page's sections in brief (id, block, title) for the chooser's «Готові
// секції» (a section taken from another page).
import type { AdminViewServerProps } from 'payload'
import React from 'react'

import { AdminPage } from '@/components/admin/ui/AdminPage'
import type { Media } from '@/payload-types'
import { blockCatalog, sectionTitle } from '@/lib/admin/sections.server'
import { categoryPath } from '@/lib/categoryPath'
import { previewSecret } from '@/utilities/generatePreviewPath'

import { Editor, type Picture } from './Editor'
import type { AbMark } from './PageBuilder'

import './index.scss'

const picture = (m: unknown): Picture | null =>
  m && typeof m === 'object' && 'id' in m
    ? { id: (m as Media).id, url: (m as Media).url ?? '', name: (m as Media).filename ?? '' }
    : null

export async function ThemeEditor(props: AdminViewServerProps) {
  const { payload } = props.initPageResult.req
  const [theme, header, products, pageDocs, catDocs, abDocs] = await Promise.all([
    payload.findGlobal({ slug: 'site-theme', overrideAccess: true, depth: 0 }),
    payload.findGlobal({ slug: 'header', overrideAccess: true, depth: 1 }),
    payload.find({
      collection: 'products',
      overrideAccess: true,
      where: { _status: { equals: 'published' } },
      sort: '-ratingCount',
      limit: 1,
      depth: 0,
      select: { slug: true },
    }),
    payload.find({
      collection: 'pages',
      overrideAccess: true,
      pagination: false,
      depth: 0,
      draft: true,
      sort: 'title',
      select: { title: true, slug: true, layout: true },
    }),
    payload.find({
      collection: 'categories',
      overrideAccess: true,
      pagination: false,
      depth: 0,
      sort: 'title',
      select: { title: true, slug: true, kind: true, layout: true },
    }),
    payload
      .find({
        collection: 'ab-tests',
        where: { kind: { equals: 'sections' } },
        pagination: false,
        depth: 0,
        overrideAccess: true,
        select: { title: true, status: true, sections: true },
      })
      .catch(() => ({ docs: [] })),
  ])
  // Sections that belong to an A/B test, for the builder's «A/B · варіант B» marks
  const ab: Record<string, AbMark> = {}
  for (const t of abDocs.docs) {
    const map = (t.sections ?? {}) as Record<string, string>
    for (const [id, v] of Object.entries(map)) {
      if (v === 'a' || v === 'b')
        ab[id] = { variant: v, test: t.title ?? '', live: t.status === 'running' }
    }
  }
  const brief = (layout: unknown) =>
    ((layout ?? []) as Record<string, unknown>[]).map((b) => ({
      id: String(b.id ?? ''),
      type: String(b.blockType),
      title: sectionTitle(b),
    }))
  // The page builder's choice: Головна first, the other pages, then category landings (a category with its own blocks)
  const targets = [
    ...pageDocs.docs
      .filter((p) => p.slug)
      .sort((a, b) => (a.slug === 'home' ? -1 : b.slug === 'home' ? 1 : 0))
      .map((p) => ({
        kind: 'pages' as const,
        id: p.id,
        label: p.slug === 'home' ? 'Головна' : p.title,
        path: p.slug === 'home' ? '/' : `/${p.slug}`,
        sections: brief(p.layout),
      })),
    ...catDocs.docs
      .filter((c) => c.slug && (c.layout?.length ?? 0) > 0)
      .map((c) => ({
        kind: 'categories' as const,
        id: c.id,
        label: c.title,
        path: categoryPath(c.slug!, c.kind),
        sections: brief(c.layout),
      })),
  ]
  const product = products.docs[0]?.slug
  return (
    <AdminPage
      className="theme-editor"
      job="content"
      props={props}
      subtitle="«Вигляд» — набір, кольори, шрифти, кути, логотип; «Сторінки» — секції сторінок. У перегляді — ваш сайт зі змінами, яких покупці ще не бачать."
      title="Вигляд сайту"
    >
      <Editor
        favicon={picture(header.favicon)}
        initial={{
          preset: theme.preset ?? null,
          accent: theme.accent ?? null,
          radius: theme.radius ?? null,
          buttons: theme.buttons ?? null,
          headerLayout: theme.headerLayout ?? null,
          cardStyle: theme.cardStyle ?? null,
          productLayout: theme.productLayout ?? null,
          footerStyle: theme.footerStyle ?? null,
          colors: Object.fromEntries(
            Object.entries(theme.colors ?? {}).filter(([k]) => k !== 'id'),
          ) as Record<string, string | null>,
          fonts: {
            heading: theme.fonts?.heading ?? null,
            body: theme.fonts?.body ?? null,
            accent: theme.fonts?.accent ?? null,
          },
          grain: theme.grain ?? null,
        }}
        builder={{
          targets,
          blocks: {
            pages: blockCatalog(payload, 'pages'),
            categories: blockCatalog(payload, 'categories'),
          },
          secret: previewSecret(),
          ab,
        }}
        logo={picture(header.logo)}
        pages={[
          { path: '/', label: 'Головна' },
          { path: '/shop', label: 'Каталог' },
          ...(product ? [{ path: `/products/${product}`, label: 'Товар' }] : []),
          { path: '/blog', label: 'Блог' },
        ]}
      />
    </AdminPage>
  )
}
