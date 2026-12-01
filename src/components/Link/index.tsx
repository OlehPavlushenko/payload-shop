// CMS link: renders a link field (custom URL or a reference to a page/post/product) as a link or a Button.
// cmsLinkHref gives the URL alone (menus use it for the active state).
import type { Page, Post, Product } from '@/payload-types'

import { Button, type ButtonProps } from '@/components/ui/button'
import { cn } from '@/utilities/cn'
import Link from 'next/link'
import React from 'react'

type CMSLinkType = {
  appearance?: 'inline' | ButtonProps['variant']
  children?: React.ReactNode
  className?: string
  label?: string | null
  newTab?: boolean | null
  reference?: {
    relationTo: 'pages' | 'posts' | 'products'
    value: Page | Post | Product | string | number
  } | null
  size?: ButtonProps['size'] | null
  type?: 'custom' | 'reference' | null
  url?: string | null
}

const prefixes: Record<string, string> = { pages: '', posts: '/blog', products: '/products' }

/** The URL a link field points to: its custom URL, or the referenced document's storefront path. */
export function cmsLinkHref({
  type,
  reference,
  url,
}: Pick<CMSLinkType, 'type' | 'reference' | 'url'>): string | null | undefined {
  if (type === 'reference' && typeof reference?.value === 'object' && reference.value.slug) {
    const { slug } = reference.value
    if (reference.relationTo === 'pages' && slug === 'home') return '/'
    return `${prefixes[reference.relationTo] ?? `/${reference.relationTo}`}/${slug}`
  }
  return url
}

export const CMSLink: React.FC<CMSLinkType> = (props) => {
  const {
    type,
    appearance = 'inline',
    children,
    className,
    label,
    newTab,
    reference,
    size: sizeFromProps,
    url,
  } = props

  const href = cmsLinkHref({ type, reference, url })

  if (!href) return null

  const size = appearance === 'link' ? 'clear' : sizeFromProps
  const newTabProps = newTab ? { rel: 'noopener noreferrer', target: '_blank' } : {}

  /* Ensure we don't break any styles set by richText */
  if (appearance === 'inline') {
    return (
      <Link className={cn(className)} href={href} {...newTabProps}>
        {label && label}
        {children && children}
      </Link>
    )
  }

  return (
    <Button asChild className={className} size={size} variant={appearance}>
      <Link className={cn(className)} href={href} {...newTabProps}>
        {label && label}
        {children && children}
      </Link>
    </Button>
  )
}
