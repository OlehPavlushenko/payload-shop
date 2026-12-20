// CMS page route (/ and /<slug>): loads a published page (drafts in preview) and renders its hero and layout
// blocks. Info pages open with the theme's page header band: their own pageHeader block, or — for pages with a
// low-impact hero (imported Shopify pages with text) — a band with the page title in place of the hero.
// Metadata via utilities/generateMeta (canonical); JSON-LD: Organization + WebSite on home, BreadcrumbList on the
// others (lib/seo). Uses the Payload Local API.
import type { Metadata } from 'next'

import { PageHeaderBand } from '@/blocks/PageHeader/Component'
import { RenderBlocks } from '@/blocks/RenderBlocks'
import { visibleSections } from '@/utilities/visibleSections'
import { RenderHero } from '@/heros/RenderHero'
import { generateMeta } from '@/utilities/generateMeta'
import { JsonLd } from '@/components/JsonLd'
import { breadcrumbLd, organizationLd, websiteLd } from '@/lib/seo'
import { NOINDEX_PAGES } from '@/lib/noindexPages'
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import { draftMode } from 'next/headers'
import { homeStaticData } from '@/lib/homeStatic'
import React from 'react'

import type { Page } from '@/payload-types'
import { notFound } from 'next/navigation'

export async function generateStaticParams() {
  const payload = await getPayload({ config: configPromise })
  const pages = await payload.find({
    collection: 'pages',
    depth: 2,
    draft: false,
    limit: 1000,
    overrideAccess: false,
    pagination: false,
    select: {
      slug: true,
    },
  })

  const params = pages.docs
    ?.filter((doc) => {
      return doc.slug !== 'home'
    })
    .map(({ slug }) => {
      return { slug }
    })

  return params
}

type Args = {
  params: Promise<{
    slug?: string
  }>
}

export default async function Page({ params }: Args) {
  const { slug = 'home' } = await params
  const url = '/' + slug

  let page = await queryPageBySlug({
    slug,
  })

  // No «home» page yet (fresh database): show the placeholder
  if (!page && slug === 'home') {
    page = homeStaticData() as Page
  }

  if (!page) {
    return notFound()
  }

  const { hero } = page
  // Draft mode (the page builder's preview): each section can be swapped in place after an edit (RenderBlocks `rev`)
  const { isEnabled: draft } = await draftMode()
  const rev = draft ? page.updatedAt : undefined
  // Sections hidden in the theme editor's page builder are left out
  const layout = visibleSections(page.layout, page.hiddenSections)
  // Structured data: the shop itself on the home page, breadcrumbs on the others
  const ld =
    slug === 'home' ? (
      <JsonLd data={[await organizationLd(), websiteLd()]} />
    ) : (
      <JsonLd data={breadcrumbLd([{ name: page.title, path: url }])} />
    )
  // The home page opens with the hero slider (or the stories strip above it), which set their own top spacing.
  const startsWithSlider =
    (!hero?.type || hero.type === 'none') &&
    ['heroSlider', 'stories'].includes(layout?.[0]?.blockType ?? '')
  const startsWithHeader =
    (!hero?.type || hero.type === 'none') && layout?.[0]?.blockType === 'pageHeader'
  const titleBand = hero?.type === 'lowImpact'

  if (startsWithHeader || titleBand) {
    return (
      <article>
        {ld}
        {titleBand && (
          <div className="sec sec--flush" data-section="page-header">
            <PageHeaderBand heading={page.title} />
          </div>
        )}
        <RenderBlocks blocks={layout} pageTitle={page.title} rev={rev} />
      </article>
    )
  }

  return (
    <article className={startsWithSlider ? 'pb-12' : 'pt-16 pb-24'}>
      {ld}
      {/* The home page's slides use h2; give the page one h1 for screen readers and SEO: its SEO title (what the
          shop is about, «Сторінки → home → SEO»), else the shop name. */}
      {slug === 'home' && (
        <h1 className="sr-only">{page.meta?.title || process.env.SITE_NAME || page.title}</h1>
      )}
      <RenderHero {...hero} />
      <RenderBlocks blocks={layout} pageTitle={page.title} rev={rev} />
    </article>
  )
}

export async function generateMetadata({ params }: Args): Promise<Metadata> {
  const { slug = 'home' } = await params

  const page = await queryPageBySlug({
    slug,
  })

  const meta = await generateMeta({ doc: page, path: slug === 'home' ? '/' : `/${slug}` })
  // Service pages (lib/noindexPages): reachable, but not for search
  return NOINDEX_PAGES.includes(slug) ? { ...meta, robots: { index: false, follow: true } } : meta
}

const queryPageBySlug = async ({ slug }: { slug: string }) => {
  const { isEnabled: draft } = await draftMode()

  const payload = await getPayload({ config: configPromise })

  const result = await payload.find({
    collection: 'pages',
    depth: 2,
    draft,
    limit: 1,
    overrideAccess: draft,
    pagination: false,
    where: {
      and: [
        {
          slug: {
            equals: slug,
          },
        },
        ...(draft ? [] : [{ _status: { equals: 'published' } }]),
      ],
    },
  })

  return result.docs?.[0] || null
}
