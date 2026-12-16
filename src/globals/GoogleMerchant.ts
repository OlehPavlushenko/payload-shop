// «Google Merchant Center» global (google-merchant; app «merchant» in «Додатки», owner only): the shop's Merchant ID and
// the API data source its products go into, plus what the sync remembers (sent offers per product, last push, the
// statuses from Google — hidden json). The page is the panel components/admin/MerchantPanel: steps to connect,
// «Перевірити й підключити», «Надіслати всі товари», «Оновити статуси», Google's reasons for rejected products.
// Endpoints (owner): GET /state, POST /connect, /push, /refresh (GoogleMerchant.endpoints.ts). Logic in lib/merchant
// (sync.server, api.server).
import type { GlobalConfig } from 'payload'

import { allow } from '@/access/roles'

import { googleMerchantEndpoints } from './GoogleMerchant.endpoints'

export const GoogleMerchant: GlobalConfig = {
  slug: 'google-merchant',
  label: 'Google Merchant Center',
  access: { read: allow('setup'), update: allow('setup') },
  admin: {
    description:
      'Товари магазину в Google: безкоштовні покази в Google Покупках і реклама товарів. Зміни ціни й наявності надходять у Google за кілька секунд.',
  },
  endpoints: googleMerchantEndpoints,
  fields: [
    {
      name: 'panel',
      type: 'ui',
      admin: { components: { Field: '@/components/admin/MerchantPanel' } },
    },
    { name: 'merchantId', type: 'text', admin: { hidden: true } },
    { name: 'dataSource', type: 'text', admin: { hidden: true } },
    { name: 'sent', type: 'json', admin: { hidden: true } },
    { name: 'status', type: 'json', admin: { hidden: true } },
    { name: 'lastPush', type: 'json', admin: { hidden: true } },
  ],
}
