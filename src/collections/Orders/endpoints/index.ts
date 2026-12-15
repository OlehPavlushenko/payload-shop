// Admin endpoints of the orders (added to the plugin's orders collection in ../checkoutFields), by job:
//   ./manage — the order's panel: GET/POST /api/orders/:id/manage, GET /api/orders/:id/label
//   ./bulk   — the list's ticked rows: POST /api/orders/bulk, GET /api/orders/labels/pdf
//   ./export — GET /api/orders/export.csv
//   ./manual — «Нове замовлення» from the admin: /api/orders/manual/{products,buyer,preview,create}
// The fixed paths (export, manual) go first: they must win over «/:id/…». Uses payload's Endpoint type.
import type { Endpoint } from 'payload'

import { bulkEndpoints } from './bulk'
import { exportEndpoints } from './export'
import { manageEndpoints } from './manage'
import { manualEndpoints } from './manual'

export const orderEndpoints: Endpoint[] = [
  ...exportEndpoints,
  ...manualEndpoints,
  ...bulkEndpoints,
  ...manageEndpoints,
]
