// Storefront header (server): reads the cached Header global (logo populated) and the site name,
// renders HeaderClient. Styles for the running line live in index.css.
import { getCachedGlobal } from '@/utilities/getGlobals'

import './index.css'
import { HeaderClient } from './index.client'

export async function Header() {
  const header = await getCachedGlobal('header', 1)()

  return <HeaderClient header={header} siteName={process.env.SITE_NAME || 'Магазин'} />
}
