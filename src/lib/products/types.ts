// Shared types of the admin products list: a table row as the server (lib/products/adminList.server) hands it to the
// browser (components/admin/ProductsList). Plain TypeScript, safe in the browser.

export type ProductRow = {
  id: number
  title: string
  sku: string
  brand: string
  photo: string | null
  photos: number
  price: number
  compareAt: number | null
  stock: number
  variants: number
  status: 'published' | 'draft'
  /** Published, with a newer draft saved over it: quick edits would publish that draft, so they are off. */
  pending: boolean
  updatedAt: string
}
