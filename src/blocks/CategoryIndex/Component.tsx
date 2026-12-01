// Category index block (the theme's main-list-collections, editorial): one wide row per category with
// products — «01», the title (h2 size), description and count, four product thumbnails and «До категорії →»; lines
// between rows; on phones the thumbnails go under the text. Uses the Payload Local API, next/image and
// lib/plural.
import configPromise from '@payload-config'
import { ArrowRight } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { getPayload } from 'payload'
import React from 'react'

import { pluralUk } from '@/lib/plural'
import type { CategoryIndexBlock as Props, Media } from '@/payload-types'

import { categoryHref } from '../shared/SectionHeading'

export async function CategoryIndexBlock({ hidden }: Props) {
  const payload = await getPayload({ config: configPromise })
  const skip = new Set((hidden ?? '').split(',').map((s) => s.trim()).filter(Boolean))
  const { docs: categories } = await payload.find({
    collection: 'categories',
    pagination: false,
    sort: 'title',
    select: { title: true, slug: true, description: true },
  })
  const rows = (
    await Promise.all(
      categories
        .filter((c) => !skip.has(c.slug ?? ''))
        .map(async (c) => {
          const products = await payload.find({
            collection: 'products',
            where: { and: [{ _status: { equals: 'published' } }, { categories: { contains: c.id } }] },
            limit: 4,
            depth: 1,
            select: { title: true, gallery: true },
          })
          const thumbs = products.docs
            .map((p) => p.gallery?.[0]?.image)
            .filter((m): m is Media => !!m && typeof m === 'object' && !!m.url)
          return { category: c, count: products.totalDocs, thumbs }
        }),
    )
  ).filter((r) => r.count > 0)

  return (
    <section className="container">
      <ul className="border-t">
        {rows.map(({ category, count, thumbs }, i) => (
          <li key={category.id}>
            <Link
              className="group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 border-b py-6 lg:grid-cols-[48px_minmax(0,1fr)_minmax(0,400px)_auto] lg:gap-12 lg:py-8"
              href={categoryHref(category)}
            >
              <span aria-hidden className="self-start text-sm font-semibold text-muted-foreground tabular-nums">
                {String(i + 1).padStart(2, '0')}
              </span>
              <span className="grid gap-2">
                <span className="font-heading text-[30px] leading-[1.1] font-bold tracking-[-0.025em] text-heading transition-colors group-hover:text-primary md:text-[36px]">
                  {category.title}
                </span>
                {category.description && (
                  <span className="max-w-[560px] text-muted-foreground">{category.description}</span>
                )}
                <span className="text-sm font-medium text-heading">
                  {count} {pluralUk(count, ['товар', 'товари', 'товарів'])}
                </span>
              </span>
              <span aria-hidden className="col-start-2 col-end-4 grid grid-cols-4 gap-2 lg:col-auto">
                {Array.from({ length: 4 }, (_, k) => (
                  <span className="relative aspect-square overflow-hidden rounded-lg bg-muted" key={k}>
                    {thumbs[k] && (
                      <Image
                        alt=""
                        className="object-cover transition-transform duration-500 group-hover:scale-105"
                        fill
                        sizes="(min-width: 1024px) 100px, 20vw"
                        src={thumbs[k].url!}
                      />
                    )}
                  </span>
                ))}
              </span>
              <span className="col-start-3 row-start-1 inline-flex items-center gap-1 self-start text-sm font-semibold whitespace-nowrap text-heading group-hover:text-primary lg:col-auto lg:row-auto lg:self-center">
                До категорії
                <ArrowRight aria-hidden className="size-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
