// «У кошик» for a product shown inside an article (blocks/ArticleProducts, the one-product row): adds one piece with
// the ecommerce plugin's cart and announces it (fly to cart, «Додано до кошика»); a product with variants links to
// its page to choose one. The button keeps its width while it works. Client component; @payloadcms/plugin-ecommerce,
// components/Cart/cartDrawer, sonner.
'use client'

import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import Link from 'next/link'
import React, { useState } from 'react'
import { toast } from '@/lib/toast'

import { announceCartAdd } from '@/components/Cart/cartDrawer'

type Props = {
  product: {
    id: number
    slug: string
    title: string
    image?: string | null
    price: number
    variants: boolean
  }
}

const cls =
  'relative inline-flex h-11 w-full items-center justify-center rounded-(--btn-radius) bg-primary px-5 text-sm font-semibold text-primary-foreground no-underline! transition-colors hover:bg-primary-hover sm:w-auto'

export function ArticleBuyButton({ product }: Props) {
  const { addItem } = useCart()
  const [busy, setBusy] = useState(false)

  if (product.variants) {
    return (
      <Link className={cls} href={`/products/${product.slug}`}>
        Обрати варіант
      </Link>
    )
  }

  return (
    <button
      className={cls}
      disabled={busy}
      onClick={async () => {
        setBusy(true)
        try {
          await addItem({ product: product.id })
          announceCartAdd({
            productId: product.id,
            title: product.title,
            image: product.image ?? null,
            price: product.price,
            quantity: 1,
          })
        } catch {
          toast.error('Не вдалося додати товар. Спробуйте ще раз.')
        } finally {
          setBusy(false)
        }
      }}
      type="button"
    >
      <span className={busy ? 'invisible' : undefined}>У кошик</span>
      {busy && <span className="absolute inset-0 grid place-items-center">Додаємо…</span>}
    </button>
  )
}
