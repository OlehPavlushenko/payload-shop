// «Тема сайту» editor (/admin/theme, a custom view, job content): the theme global (globals/SiteTheme) and the
// logo / favicon of the Header global on one page, with the storefront live in a frame beside the controls. Loads the
// saved values, a product for the «Товар» preview page, and hands them to ./Editor (client). ui/AdminPage frame.
import type { AdminViewServerProps } from 'payload'
import React from 'react'

import { AdminPage } from '@/components/admin/ui/AdminPage'
import type { Media } from '@/payload-types'

import { Editor, type Picture } from './Editor'

import './index.scss'

const picture = (m: unknown): Picture | null =>
  m && typeof m === 'object' && 'id' in m ? { id: (m as Media).id, url: (m as Media).url ?? '', name: (m as Media).filename ?? '' } : null

export async function ThemeEditor(props: AdminViewServerProps) {
  const { payload } = props.initPageResult.req
  const [theme, header, products] = await Promise.all([
    payload.findGlobal({ slug: 'site-theme', depth: 0 }),
    payload.findGlobal({ slug: 'header', depth: 1 }),
    payload.find({ collection: 'products', where: { _status: { equals: 'published' } }, sort: '-ratingCount', limit: 1, depth: 0, select: { slug: true } }),
  ])
  const product = products.docs[0]?.slug
  return (
    <AdminPage
      className="theme-editor"
      job="content"
      props={props}
      subtitle="Набір, кольори, шрифти, кути, логотип. Праворуч — ваш сайт із незбереженими змінами; покупці побачать їх після «Зберегти»."
      title="Тема сайту"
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
          colors: Object.fromEntries(Object.entries(theme.colors ?? {}).filter(([k]) => k !== 'id')) as Record<string, string | null>,
          fonts: { heading: theme.fonts?.heading ?? null, body: theme.fonts?.body ?? null, accent: theme.fonts?.accent ?? null },
          grain: theme.grain ?? null,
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
