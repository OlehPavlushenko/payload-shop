// Product page in the BioHarmony look: breadcrumbs, title, gallery (right on desktop), buy box with option
// pills, stock, quantity and «У кошик», delivery info, description and «Схожі товари». Selection lives in
// the URL (?variant=…). Uses the Payload Local API (draft-aware), product/* components and JSON-LD.
import type { Category, Media, Product } from '@/payload-types'

import { RenderBlocks } from '@/blocks/RenderBlocks'
import type { ProductCardData } from '@/components/ProductCard'
import { Gallery } from '@/components/product/Gallery'
import { ProductBuyBox } from '@/components/product/ProductBuyBox'
import { RelatedProducts } from '@/components/product/RelatedProducts'
import { RichText } from '@/components/RichText'
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import { draftMode } from 'next/headers'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import React from 'react'
import { Metadata } from 'next'

type Args = {
  params: Promise<{
    slug: string
  }>
}

export async function generateMetadata({ params }: Args): Promise<Metadata> {
  const { slug } = await params
  const product = await queryProductBySlug({ slug })

  if (!product) return notFound()

  const gallery = product.gallery?.filter((item) => typeof item.image === 'object') || []

  const metaImage = typeof product.meta?.image === 'object' ? product.meta?.image : undefined
  const canIndex = product._status === 'published'

  const seoImage = metaImage || (gallery.length ? (gallery[0]?.image as Media) : undefined)

  return {
    description: product.meta?.description || '',
    openGraph: seoImage?.url
      ? {
          images: [
            {
              alt: seoImage?.alt,
              height: seoImage.height!,
              url: seoImage?.url,
              width: seoImage.width!,
            },
          ],
        }
      : null,
    robots: {
      follow: canIndex,
      googleBot: {
        follow: canIndex,
        index: canIndex,
      },
      index: canIndex,
    },
    title: product.meta?.title || product.title,
  }
}

export default async function ProductPage({ params }: Args) {
  const { slug } = await params
  const product = await queryProductBySlug({ slug })

  if (!product) return notFound()

  const gallery =
    product.gallery
      ?.filter((item) => typeof item.image === 'object')
      .map((item) => ({
        ...item,
        image: item.image as Media,
      })) || []

  const metaImage = typeof product.meta?.image === 'object' ? product.meta?.image : undefined
  const hasStock = product.enableVariants
    ? product?.variants?.docs?.some((variant) => {
        if (typeof variant !== 'object') return false
        return variant.inventory && variant?.inventory > 0
      })
    : product.inventory! > 0

  let price = product.priceInUAH

  if (product.enableVariants && product?.variants?.docs?.length) {
    price = product?.variants?.docs?.reduce((acc, variant) => {
      if (typeof variant === 'object' && variant?.priceInUAH && acc && variant?.priceInUAH > acc) {
        return variant.priceInUAH
      }
      return acc
    }, price)
  }

  const productJsonLd = {
    name: product.title,
    '@context': 'https://schema.org',
    '@type': 'Product',
    description: product.description,
    image: metaImage?.url,
    offers: {
      '@type': 'AggregateOffer',
      availability: hasStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      price: price,
      priceCurrency: 'UAH',
    },
  }

  const category = product.categories?.find((c): c is Category => typeof c === 'object')
  const related = await queryRelatedProducts(product)

  return (
    <React.Fragment>
      <script
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(productJsonLd),
        }}
        type="application/ld+json"
      />
      <div className="container pt-6 pb-4 md:pt-8">
        {/* Phone: crumbs, title, photos, buy box. Desktop: crumbs + title + buy box left, photos right. */}
        <div className="grid grid-cols-[minmax(0,1fr)] gap-x-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:grid-rows-[auto_1fr] xl:gap-x-16">
          <div className="lg:col-start-1 lg:row-start-1">
            <nav aria-label="Навігаційний ланцюжок" className="mb-3 text-sm text-muted-foreground">
              <ol className="flex items-center gap-x-1.5 whitespace-nowrap">
                <li>
                  <Link className="hover:text-primary" href="/">
                    Головна
                  </Link>
                </li>
                {category?.slug && (
                  <li className="flex shrink-0 items-center gap-x-1.5">
                    <span aria-hidden>/</span>
                    <Link className="hover:text-primary" href={`/shop?category=${category.slug}`}>
                      {category.title}
                    </Link>
                  </li>
                )}
                <li className="flex min-w-0 items-center gap-x-1.5">
                  <span aria-hidden>/</span>
                  <span aria-current="page" className="truncate text-foreground">
                    {product.title}
                  </span>
                </li>
              </ol>
            </nav>
            <h1 className="mb-5 text-[28px] leading-tight md:text-4xl lg:mb-6">{product.title}</h1>
          </div>

          <div className="mb-6 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mb-0">
            <div className="lg:sticky lg:top-6">
              <Gallery gallery={gallery} title={product.title} />
            </div>
          </div>

          <div className="lg:col-start-1 lg:row-start-2">
            <ProductBuyBox product={product} />
          </div>
        </div>

        {product.description ? (
          <section
            aria-labelledby="description-title"
            className="mt-12 rounded-[var(--radius)] border border-border bg-card p-5 md:mt-16 md:p-8 lg:p-10"
          >
            <h2 className="mb-4 text-xl md:text-2xl" id="description-title">
              Опис
            </h2>
            <RichText
              className="mx-0 max-w-3xl text-[15px] leading-relaxed text-foreground"
              data={product.description}
              enableGutter={false}
            />
          </section>
        ) : null}
      </div>

      {product.layout?.length ? <RenderBlocks blocks={product.layout} /> : <></>}

      <RelatedProducts products={related} />

      {/* Room for the phone's sticky buy bar, so it never covers the last lines. */}
      <div aria-hidden className="h-20 lg:hidden" />
    </React.Fragment>
  )
}

/** product.relatedProducts, or else other products from the same categories (up to 10). */
async function queryRelatedProducts(product: Product): Promise<ProductCardData[]> {
  const pick = (p: Product): ProductCardData => ({
    id: p.id,
    title: p.title,
    slug: p.slug,
    gallery: p.gallery,
    priceInUAH: p.priceInUAH,
    enableVariants: p.enableVariants,
    inventory: p.inventory,
    categories: p.categories,
  })
  const chosen = (product.relatedProducts ?? []).filter(
    (p): p is Product => typeof p === 'object' && p._status === 'published',
  )
  if (chosen.length) return chosen.map(pick)

  const categoryIDs = (product.categories ?? []).map((c) => (typeof c === 'object' ? c.id : c))
  if (!categoryIDs.length) return []

  const payload = await getPayload({ config: configPromise })
  const result = await payload.find({
    collection: 'products',
    depth: 1,
    limit: 10,
    pagination: false,
    select: {
      title: true,
      slug: true,
      gallery: true,
      priceInUAH: true,
      enableVariants: true,
      inventory: true,
      categories: true,
    },
    where: {
      and: [
        { id: { not_equals: product.id } },
        { categories: { in: categoryIDs } },
        { _status: { equals: 'published' } },
      ],
    },
  })
  return result.docs.map((p) => pick(p as Product))
}

const queryProductBySlug = async ({ slug }: { slug: string }) => {
  const { isEnabled: draft } = await draftMode()

  const payload = await getPayload({ config: configPromise })

  const result = await payload.find({
    collection: 'products',
    depth: 3,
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
    populate: {
      variants: {
        title: true,
        priceInUAH: true,
        inventory: true,
        options: true,
      },
    },
  })

  return result.docs?.[0] || null
}
