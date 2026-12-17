// The link between the product form's variants table (./index.tsx VariantsEditor) and its publish button
// (components/admin/ProductPublish): whether the table has unsaved changes, and a save that resolves with the
// product fields the form must take over ({ enableVariants, variantTypes, priceInUAH }) or null when it failed, and
// whether a sold row has a price (then the variants are the product's price for the publish check).
// One product form is open at a time, so a module-level slot is enough. Plain TypeScript, browser only.

export type ProductFromVariants = {
  enableVariants: boolean
  variantTypes: number[]
  priceInUAH: number | null
}

export const variantsBridge: {
  dirty: boolean
  priced: boolean
  save: (() => Promise<ProductFromVariants | null>) | null
} = { dirty: false, priced: false, save: null }
