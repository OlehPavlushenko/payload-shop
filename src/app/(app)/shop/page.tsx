// Shop page: product grid filtered by search, category and sort; uses the Payload Local API.
import { Grid } from '@/components/Grid'
import { ProductGridItem } from '@/components/ProductGridItem'
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import React from 'react'
import { pluralUk } from '@/lib/plural'

export const metadata = {
  description: 'Пошук товарів у магазині.',
  title: 'Магазин',
}

type SearchParams = { [key: string]: string | string[] | undefined }

type Props = {
  searchParams: Promise<SearchParams>
}

export default async function ShopPage({ searchParams }: Props) {
  const { q: searchValue, sort, category: categorySlug } = await searchParams
  const payload = await getPayload({ config: configPromise })

  // ?category=<slug> (stable across re-imports) → the category's id for the products query.
  const category =
    typeof categorySlug === 'string'
      ? ((
          await payload.find({
            collection: 'categories',
            where: { slug: { equals: categorySlug } },
            limit: 1,
            select: { title: true },
          })
        ).docs[0]?.id ?? -1)
      : undefined

  const products = await payload.find({
    collection: 'products',
    draft: false,
    overrideAccess: false,
    select: {
      title: true,
      slug: true,
      gallery: true,
      categories: true,
      priceInUAH: true,
    },
    ...(sort ? { sort } : { sort: 'title' }),
    ...(searchValue || category
      ? {
          where: {
            and: [
              {
                _status: {
                  equals: 'published',
                },
              },
              ...(searchValue
                ? [
                    {
                      or: [
                        {
                          title: {
                            like: searchValue,
                          },
                        },
                        {
                          description: {
                            like: searchValue,
                          },
                        },
                      ],
                    },
                  ]
                : []),
              ...(category
                ? [
                    {
                      categories: {
                        contains: category,
                      },
                    },
                  ]
                : []),
            ],
          },
        }
      : {}),
  })

  const resultsText = pluralUk(products.docs.length, ['товар', 'товари', 'товарів'])

  return (
    <div>
      {searchValue ? (
        <p className="mb-4">
          {products.docs?.length === 0
            ? 'Немає товарів за запитом '
            : `Знайдено ${products.docs.length} ${resultsText} за запитом `}
          <span className="font-bold">«{searchValue}»</span>
        </p>
      ) : null}

      {!searchValue && products.docs?.length === 0 && (
        <p className="mb-4">Товарів не знайдено. Спробуйте інші фільтри.</p>
      )}

      {products?.docs.length > 0 ? (
        <Grid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {products.docs.map((product) => {
            return <ProductGridItem key={product.id} product={product} />
          })}
        </Grid>
      ) : null}
    </div>
  )
}
