// /catalog/<slug>: a category's products with filters (components/catalog/categoryPage; a brand → /brands/<slug>).
import {
  categoryMetadata,
  categoryPage,
  type CategoryPageProps,
} from '@/components/catalog/categoryPage'

export const generateMetadata = categoryMetadata

export default function CatalogPage(props: CategoryPageProps) {
  return categoryPage(props, '/catalog')
}
