// Endpoint of «Підписки» (collections/Subscriptions): POST /api/subscriptions/:id/manage — the managers' actions on a
// subscription from its page (components/admin/SubscriptionPanel); the logic is lib/subscriptions.server
// manageEndpoint.
import type { Endpoint } from 'payload'

export const subscriptionEndpoints: Endpoint[] = [
  {
    path: '/:id/manage',
    method: 'post',
    handler: async (req) => (await import('@/lib/subscriptions.server')).manageEndpoint(req),
  },
]
