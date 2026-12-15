// /brands/<slug>: a brand's page — its story blocks and products (components/catalog/categoryPage; another
// category → /catalog/<slug>).
import {
  categoryMetadata,
  categoryPage,
  type CategoryPageProps,
} from '@/components/catalog/categoryPage'

export const generateMetadata = categoryMetadata

export default function BrandPage(props: CategoryPageProps) {
  return categoryPage(props, '/brands')
}
