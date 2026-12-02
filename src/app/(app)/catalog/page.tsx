// /catalog without a category: the list of categories lives at /categories.
import { permanentRedirect } from 'next/navigation'

export default function CatalogIndex() {
  permanentRedirect('/categories')
}
