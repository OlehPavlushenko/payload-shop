// «Переїзд з іншої платформи» global (shop-import; app «migration» in «Додатки», owner only): the owner gives the old
// shop's export (a file: Prom / Horoshop / Rozetka YML, Prom XLSX / CSV, Horoshop, WooCommerce CSV; or the feed's
// address), reads the report (lib/migration planImport) and presses «Перенести» (runImport in the background; the
// page polls the progress). `state` (hidden json) keeps the last file's name, report and result; the file itself
// waits in data/imports/. Endpoints (owner): GET /state, POST /read (multipart «file» or JSON { url }), POST /run
// { publish, redirects } (ShopImport.endpoints.ts). The page's panel = components/admin/ShopImportPanel.
import type { GlobalConfig } from 'payload'

import { allow } from '@/access/roles'

import { shopImportEndpoints } from './ShopImport.endpoints'

export type { ImportState } from './ShopImport.endpoints'

export const ShopImport: GlobalConfig = {
  slug: 'shop-import',
  label: 'Переїзд з іншої платформи',
  access: { read: allow('setup'), update: allow('setup') },
  admin: {
    description:
      'Товари, фото, варіанти, характеристики й категорії зі старого магазину (Prom, Horoshop, Rozetka, WooCommerce) — і переадресації зі старих адрес, щоб не втратити позиції в Google.',
  },
  endpoints: shopImportEndpoints,
  fields: [
    {
      name: 'panel',
      type: 'ui',
      admin: { components: { Field: '@/components/admin/ShopImportPanel#ShopImportPanel' } },
    },
    { name: 'state', type: 'json', admin: { hidden: true } },
  ],
}
