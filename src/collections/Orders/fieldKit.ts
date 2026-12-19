// Small helpers the order field files share (./checkoutFields, ./orderSidebar, ./orderDataTab, ./orderMoneyFields):
// field access for the orders job and select options from the lib/checkout/options maps. Uses access/roles.
import { allowField } from '@/access/roles'

// The shop's own notes on an order (manager's note, recovery, payment answers, refunds, where it came from): the
// orders job reads them; a buyer reading their own order over the API doesn't (the storefront reads with overrideAccess)
export const staffOnly = allowField('orders')

export const options = (o: Record<string, string | { label: string }>) =>
  Object.entries(o).map(([value, v]) => ({ value, label: typeof v === 'string' ? v : v.label }))
